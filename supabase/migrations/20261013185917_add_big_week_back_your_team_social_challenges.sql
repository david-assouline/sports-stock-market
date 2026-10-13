-- Rewards scale with effort, and three weekly challenges join the game:
--   Big week        10 buys or sells this week          gift of 3 shares
--   Back your team  buy a team on a day it plays         gift of 1 share
--   Social          follow 3 players this week           gift of 1 share
-- Harder badges pay bigger gifts: 30-day streak 10, Called it 5, Across the
-- field 3. Coin rewards stay as the fallback when no team is eligible.
ALTER TABLE public.game_challenges DROP CONSTRAINT IF EXISTS game_challenges_openings_check;
ALTER TABLE public.game_badges DROP CONSTRAINT IF EXISTS game_badges_openings_check;
ALTER TABLE public.game_challenges ADD CONSTRAINT game_challenges_openings_check CHECK (openings BETWEEN 0 AND 100);
ALTER TABLE public.game_badges ADD CONSTRAINT game_badges_openings_check CHECK (openings BETWEEN 0 AND 100);
UPDATE public.game_badges SET openings=10 WHERE key='streak-30';
UPDATE public.game_badges SET openings=5 WHERE key='called-it';
UPDATE public.game_badges SET openings=3 WHERE key='four-sports';

INSERT INTO public.game_challenges(key,name,detail,target,reward,position,openings) VALUES
  ('big-week','Big week','Make 10 buys or sells this week.',10,75,4,3),
  ('back-your-team','Back your team','Buy a team on a day it plays.',1,25,5,1),
  ('social','Social','Follow 3 players this week.',3,25,6,1);

CREATE OR REPLACE FUNCTION public.track_game_progress(p_user UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s game_states%ROWTYPE; w DATE; w_start TIMESTAMPTZ; w_end TIMESTAMPTZ;
  visits INTEGER; trades INTEGER; sports INTEGER; game_day_buys INTEGER; follows_made INTEGER;
BEGIN
  SELECT * INTO s FROM game_states WHERE user_id=p_user;
  IF NOT FOUND THEN RETURN; END IF;
  w:=date_trunc('week',NOW() AT TIME ZONE s.timezone)::date;
  w_start:=w::timestamp AT TIME ZONE s.timezone;
  w_end:=(w+7)::timestamp AT TIME ZONE s.timezone;
  SELECT count(*) INTO visits FROM game_visits WHERE user_id=p_user AND day>=w AND day<w+7;
  SELECT count(*) INTO trades FROM transactions WHERE user_id=p_user AND type IN ('BUY','SELL') AND status='COMPLETED'
    AND created_at>=w_start AND created_at<w_end;
  SELECT count(DISTINCT sport) INTO sports FROM holdings WHERE user_id=p_user AND quantity>0;
  -- A buy counts when that team has a game on the same local calendar day.
  SELECT count(*) INTO game_day_buys FROM transactions tx JOIN teams t ON t.id=tx.team_id
  WHERE tx.user_id=p_user AND tx.type='BUY' AND tx.status='COMPLETED'
    AND tx.created_at>=w_start AND tx.created_at<w_end
    AND EXISTS(SELECT 1 FROM games g WHERE g.sport_title=t.sport::text
      AND (g.home_team=t.full_name OR g.away_team=t.full_name)
      AND (g.commence_time AT TIME ZONE s.timezone)::date=(tx.created_at AT TIME ZONE s.timezone)::date);
  SELECT count(*) INTO follows_made FROM follows WHERE follower_id=p_user AND created_at>=w_start AND created_at<w_end;
  INSERT INTO game_progress(user_id,week,challenge_key,progress,completed_at)
  SELECT p_user,w,c.key,LEAST(c.target,x.value),CASE WHEN x.value>=c.target THEN NOW() END
  FROM game_challenges c JOIN (VALUES('three-days',visits),('trade',trades),('two-sports',sports),
    ('big-week',trades),('back-your-team',game_day_buys),('social',follows_made)) x(key,value) ON x.key=c.key
  ON CONFLICT(user_id,week,challenge_key) DO UPDATE SET
    progress=GREATEST(game_progress.progress,EXCLUDED.progress),
    completed_at=COALESCE(game_progress.completed_at,EXCLUDED.completed_at);
  INSERT INTO game_earned_badges(user_id,badge_key)
  SELECT p_user,b.key FROM game_badges b WHERE
    (b.key='first-trade' AND EXISTS(SELECT 1 FROM transactions WHERE user_id=p_user AND type IN ('BUY','SELL') AND status='COMPLETED')) OR
    (b.key='streak-7' AND s.best_streak>=7) OR (b.key='streak-30' AND s.best_streak>=30) OR
    (b.key='diamond-hands' AND EXISTS(SELECT 1 FROM holdings WHERE user_id=p_user AND quantity>0 AND first_purchased_at<=NOW()-INTERVAL '7 days')) OR
    (b.key='four-sports' AND sports>=4) OR
    (b.key='called-it' AND EXISTS(SELECT 1 FROM transactions WHERE user_id=p_user AND status='COMPLETED' AND amount>0 AND type IN ('CHAMPIONSHIP','SEASON_PAYOUT')))
  ON CONFLICT DO NOTHING;
END;
$$;
REVOKE ALL ON FUNCTION public.track_game_progress(UUID) FROM PUBLIC,anon,authenticated;

-- Following someone counts toward Social right away, like trades do.
CREATE FUNCTION public.track_game_follow()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  PERFORM track_game_progress(NEW.follower_id);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.track_game_follow() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER track_game_follow AFTER INSERT ON public.follows
  FOR EACH ROW EXECUTE FUNCTION public.track_game_follow();

CREATE INDEX IF NOT EXISTS idx_follows_follower_created ON public.follows(follower_id,created_at);
CREATE INDEX IF NOT EXISTS idx_games_home_team_commence ON public.games(home_team,commence_time);
CREATE INDEX IF NOT EXISTS idx_games_away_team_commence ON public.games(away_team,commence_time);

-- Five more badges:
--   Hundred-day streak  open 100 days in a row                        gift of 25
--   Bought low          sell a team for 50%+ more than you paid        gift of 5
--   Playoff believer    hold a team through a playoff win              gift of 3
--   Full house          hold 10 different teams at once                gift of 3
--   Weekly regular      finish every weekly challenge in one week      gift of 5
-- The games feed has no playoff flag, so playoff windows are kept per sport
-- here and need a new row each season (admin-maintained).
CREATE TABLE public.game_playoff_windows (
  sport sport NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  label TEXT NOT NULL,
  PRIMARY KEY (sport, starts_at),
  CHECK (ends_at > starts_at)
);
ALTER TABLE public.game_playoff_windows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view playoff windows" ON public.game_playoff_windows FOR SELECT USING (true);
-- Approximate dates for the current seasons; widen if a league schedules outside them.
INSERT INTO public.game_playoff_windows(sport,starts_at,ends_at,label) VALUES
  ('MLB','2026-09-29 00:00-04','2026-11-10 00:00-05','2026 postseason'),
  ('NFL','2027-01-08 00:00-05','2027-02-20 00:00-05','2026 season playoffs'),
  ('NBA','2027-04-17 00:00-04','2027-06-30 00:00-04','2027 playoffs'),
  ('NHL','2027-04-17 00:00-04','2027-06-30 00:00-04','2027 playoffs');

INSERT INTO public.game_badges(key,name,detail,reward,position,openings) VALUES
  ('streak-100','Hundred-day streak','Open the app 100 days in a row.',100,7,25),
  ('bought-low','Bought low','Sell a team for 50% more than you paid.',50,8,5),
  ('playoff-believer','Playoff believer','Hold a team through a playoff win.',50,9,3),
  ('full-house','Full house','Hold 10 different teams at once.',50,10,3),
  ('weekly-regular','Weekly regular','Finish every weekly challenge in one week.',50,11,5);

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
    (b.key='called-it' AND EXISTS(SELECT 1 FROM transactions WHERE user_id=p_user AND status='COMPLETED' AND amount>0 AND type IN ('CHAMPIONSHIP','SEASON_PAYOUT'))) OR
    (b.key='streak-100' AND s.best_streak>=100) OR
    -- Realized gain of at least half the cost of the shares sold.
    (b.key='bought-low' AND EXISTS(SELECT 1 FROM transactions WHERE user_id=p_user AND type='SELL' AND status='COMPLETED'
      AND cost_basis>0 AND realized_pnl>=0.5*cost_basis)) OR
    (b.key='full-house' AND (SELECT count(*) FROM holdings WHERE user_id=p_user AND quantity>0)>=10) OR
    -- Every weekly challenge done in this week.
    (b.key='weekly-regular' AND (SELECT count(*) FROM game_progress p WHERE p.user_id=p_user AND p.week=w AND p.completed_at IS NOT NULL)
      >=(SELECT count(*) FROM game_challenges)) OR
    -- Still holding a team bought before it won a game inside its sport's playoff window.
    (b.key='playoff-believer' AND EXISTS(
      SELECT 1 FROM holdings h JOIN teams t ON t.id=h.team_id
        JOIN games g ON g.sport_title=t.sport::text AND g.completed AND (g.home_team=t.full_name OR g.away_team=t.full_name)
        JOIN game_playoff_windows pw ON pw.sport=t.sport AND g.commence_time>=pw.starts_at AND g.commence_time<pw.ends_at
      WHERE h.user_id=p_user AND h.quantity>0 AND h.first_purchased_at<g.commence_time
        AND (SELECT (x->>'score')::numeric FROM jsonb_array_elements(g.scores) x WHERE x->>'name'=t.full_name LIMIT 1)
          >(SELECT (x->>'score')::numeric FROM jsonb_array_elements(g.scores) x WHERE x->>'name'<>t.full_name LIMIT 1)))
  ON CONFLICT DO NOTHING;
END;
$$;
REVOKE ALL ON FUNCTION public.track_game_progress(UUID) FROM PUBLIC,anon,authenticated;

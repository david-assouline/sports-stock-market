-- "Call it": one free pick a day on today's featured game (game_featured,
-- America/New_York slate day). No coins are staked, so it stays a contest.
--
-- Rules (mirrored in apps/mobile/src/lib/call-it.ts):
-- * make_call(p_team): only today's featured game, only before kickoff. One
--   call per player per day (primary key); picking again before kickoff
--   changes it.
-- * get_call() settles lazily. A completed game with numeric scores for both
--   sides is a win or a loss by the picked side; a tie, or a game still
--   unresolved 3 days after kickoff, is void. (games has no winner column;
--   scores are [{name, score}] strings, matched like get_team_latest_results.)
-- * Streak = consecutive wins over settled, non-void calls in day order. Only
--   a wrong call breaks it; skipped days and voids don't. Calls after one
--   still waiting on its result aren't counted yet, so a late loss can't undo
--   a milestone already paid.
-- * Milestones 3, 7 and 15 pay one gift unlock of 1, 2 and 5 shares
--   (grant_share_opening, kind 'call'). The key is the milestone plus the
--   run's first call day, e.g. call-streak-3:2026-10-20, so each run can earn
--   them again and a run can't earn one twice. ('called-it' is an unrelated
--   badge.) Call gifts land straight in the Home inbox (claimed_at set).

CREATE TABLE public.calls (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  game_id TEXT NOT NULL,
  home_team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  away_team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  pick_team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  kickoff TIMESTAMPTZ NOT NULL,
  result TEXT CHECK (result IN ('win','loss','void')),
  home_score INTEGER,
  away_score INTEGER,
  settled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id,day),
  CONSTRAINT calls_pick_in_game CHECK (pick_team_id IN (home_team_id,away_team_id)),
  CONSTRAINT calls_settled CHECK ((result IS NULL)=(settled_at IS NULL))
);
CREATE INDEX idx_calls_unsettled ON public.calls(user_id,kickoff) WHERE result IS NULL;
CREATE INDEX idx_calls_game ON public.calls(game_id);
CREATE TRIGGER update_calls_updated_at BEFORE UPDATE ON public.calls
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.calls ENABLE ROW LEVEL SECURITY;
CREATE POLICY calls_owner_read ON public.calls FOR SELECT TO authenticated USING (user_id=(SELECT auth.uid()));
REVOKE ALL ON public.calls FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.calls TO authenticated;

-- Settles a player's calls whose game has a result (or timed out). Returns
-- how many settled.
CREATE FUNCTION public.call_settle(p_user UUID)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE n INTEGER;
BEGIN
  WITH due AS (
    SELECT c.user_id,c.day,c.kickoff,c.pick_team_id=c.home_team_id AS picked_home,
      COALESCE(g.completed,false) AS completed,
      (SELECT (s->>'score')::int FROM jsonb_array_elements(
          CASE WHEN jsonb_typeof(g.scores)='array' THEN g.scores ELSE '[]'::jsonb END) s
        WHERE s->>'name'=g.home_team AND s->>'score' ~ '^[0-9]{1,6}$' LIMIT 1) AS hs,
      (SELECT (s->>'score')::int FROM jsonb_array_elements(
          CASE WHEN jsonb_typeof(g.scores)='array' THEN g.scores ELSE '[]'::jsonb END) s
        WHERE s->>'name'=g.away_team AND s->>'score' ~ '^[0-9]{1,6}$' LIMIT 1) AS aw
    FROM calls c LEFT JOIN games g ON g.id=c.game_id
    WHERE c.user_id=p_user AND c.result IS NULL AND c.kickoff<=NOW()
  ), r AS (
    SELECT due.*,
      completed AND hs IS NOT NULL AND aw IS NOT NULL AS final,
      CASE
        WHEN completed AND hs IS NOT NULL AND aw IS NOT NULL THEN
          CASE WHEN hs=aw THEN 'void' WHEN (hs>aw)=picked_home THEN 'win' ELSE 'loss' END
        WHEN NOW()>=kickoff+INTERVAL '3 days' THEN 'void'
      END AS outcome
    FROM due
  )
  UPDATE calls c SET result=r.outcome,settled_at=NOW(),
    home_score=CASE WHEN r.final THEN r.hs END,away_score=CASE WHEN r.final THEN r.aw END
  FROM r WHERE c.user_id=r.user_id AND c.day=r.day AND c.result IS NULL AND r.outcome IS NOT NULL;
  GET DIAGNOSTICS n=ROW_COUNT;
  RETURN n;
END;
$$;
REVOKE ALL ON FUNCTION public.call_settle(UUID) FROM PUBLIC,anon,authenticated;

-- Runs of correct calls (first day, wins), counted over settled calls before
-- the first one still waiting on its result.
CREATE FUNCTION public.call_runs(p_user UUID)
RETURNS TABLE(first_day DATE,wins INTEGER,last_day DATE)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  WITH counted AS (
    SELECT day,result,sum((result='loss')::int) OVER (ORDER BY day) AS grp
    FROM calls
    WHERE user_id=p_user AND result IN ('win','loss')
      AND day<COALESCE((SELECT min(day) FROM calls WHERE user_id=p_user AND result IS NULL),'infinity'::date)
  )
  SELECT min(day),count(*)::int,max(day) FROM counted WHERE result='win' GROUP BY grp
$$;
REVOKE ALL ON FUNCTION public.call_runs(UUID) FROM PUBLIC,anon,authenticated;

-- Pays every milestone a run has reached and not yet been paid. Returns how
-- many gifts it granted.
CREATE FUNCTION public.call_reward(p_user UUID)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m RECORD; granted INTEGER:=0;
BEGIN
  FOR m IN
    SELECT 'call-streak-'||v.at||':'||r.first_day AS k,v.at,v.shares
    FROM call_runs(p_user) r
    JOIN (VALUES (3,1),(7,2),(15,5)) v(at,shares) ON v.at<=r.wins
    WHERE NOT EXISTS(SELECT 1 FROM game_rewards gr WHERE gr.user_id=p_user
      AND gr.key='call-streak-'||v.at||':'||r.first_day)
    ORDER BY r.first_day,v.at
  LOOP
    IF grant_share_opening(p_user,m.k,'call','Call it: '||m.at||' in a row',m.shares) THEN
      UPDATE game_rewards SET claimed_at=COALESCE(claimed_at,NOW()) WHERE user_id=p_user AND key=m.k;
      granted:=granted+1;
    END IF;
  END LOOP;
  RETURN granted;
END;
$$;
REVOKE ALL ON FUNCTION public.call_reward(UUID) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.call_team_json(p_team UUID)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT jsonb_build_object('id',t.id,'name',t.team_name,'fullName',t.full_name,'ticker',t.team_abbreviation,
    'color',t.color,'secondary',t.secondary_color,'league',t.sport)
  FROM teams t WHERE t.id=p_team
$$;
REVOKE ALL ON FUNCTION public.call_team_json(UUID) FROM PUBLIC,anon,authenticated;

-- Today's game, the player's pick, the latest result and the streak.
-- Settles and pays milestones on the way.
CREATE FUNCTION public.get_call()
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid(); today DATE:=(NOW() AT TIME ZONE 'America/New_York')::date;
  f game_featured_days%ROWTYPE; granted INTEGER:=0; streak INTEGER; best INTEGER;
  mine calls%ROWTYPE; featured JSONB; pending JSONB; last JSONB; next JSONB;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.'; END IF;
  PERFORM call_settle(uid);
  granted:=call_reward(uid);

  f:=game_featured(today);
  IF f.day IS NOT NULL THEN
    featured:=jsonb_build_object('gameId',f.game_id,'kickoff',f.kickoff,
      'lockSeconds',GREATEST(0,ceil(extract(epoch FROM f.kickoff-NOW())))::int,
      'locked',NOW()>=f.kickoff,
      'home',call_team_json(f.home_team_id),'away',call_team_json(f.away_team_id));
  END IF;
  SELECT * INTO mine FROM calls WHERE user_id=uid AND day=today;

  SELECT jsonb_build_object('day',c.day,'pick',p.team_name,'home',h.team_name,'away',a.team_name) INTO pending
  FROM calls c JOIN teams p ON p.id=c.pick_team_id JOIN teams h ON h.id=c.home_team_id JOIN teams a ON a.id=c.away_team_id
  WHERE c.user_id=uid AND c.day<today AND c.result IS NULL ORDER BY c.day DESC LIMIT 1;

  SELECT jsonb_build_object('day',c.day,'result',c.result,'pick',p.team_name,'home',h.team_name,'away',a.team_name,
    'homeScore',c.home_score,'awayScore',c.away_score) INTO last
  FROM calls c JOIN teams p ON p.id=c.pick_team_id JOIN teams h ON h.id=c.home_team_id JOIN teams a ON a.id=c.away_team_id
  WHERE c.user_id=uid AND c.result IS NOT NULL AND c.day>=today-3 ORDER BY c.day DESC LIMIT 1;

  -- Current streak: the run that no loss has followed.
  SELECT COALESCE((SELECT r.wins FROM call_runs(uid) r
      WHERE NOT EXISTS(SELECT 1 FROM calls c WHERE c.user_id=uid AND c.result='loss' AND c.day>r.last_day)
      ORDER BY r.first_day DESC LIMIT 1),0),
    COALESCE((SELECT max(r.wins) FROM call_runs(uid) r),0)
  INTO streak,best;
  SELECT jsonb_build_object('at',v.at,'shares',v.shares) INTO next
  FROM (VALUES (3,1),(7,2),(15,5)) v(at,shares) WHERE v.at>streak ORDER BY v.at LIMIT 1;

  RETURN jsonb_build_object('day',today,'featured',featured,
    'pick',CASE WHEN mine.day IS NOT NULL AND mine.game_id=f.game_id THEN mine.pick_team_id END,
    'pending',pending,'last',last,'streak',streak,'best',best,'next',next,'granted',granted);
END;
$$;
REVOKE ALL ON FUNCTION public.get_call() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_call() TO authenticated;

-- Calls (or changes) today's pick. Only today's featured game, only before
-- kickoff.
CREATE FUNCTION public.make_call(p_team UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid(); today DATE:=(NOW() AT TIME ZONE 'America/New_York')::date;
  f game_featured_days%ROWTYPE;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.'; END IF;
  f:=game_featured(today);
  IF f.day IS NULL THEN RAISE EXCEPTION 'No game to call today.'; END IF;
  IF NOW()>=f.kickoff THEN RAISE EXCEPTION 'This game has started. Calls are locked.'; END IF;
  IF p_team IS NULL OR p_team NOT IN (f.home_team_id,f.away_team_id) THEN
    RAISE EXCEPTION 'Pick one of the two teams.'; END IF;
  INSERT INTO calls(user_id,day,game_id,home_team_id,away_team_id,pick_team_id,kickoff)
  VALUES(uid,today,f.game_id,f.home_team_id,f.away_team_id,p_team,f.kickoff)
  ON CONFLICT(user_id,day) DO UPDATE SET pick_team_id=EXCLUDED.pick_team_id
  WHERE calls.result IS NULL AND calls.game_id=EXCLUDED.game_id;
  RETURN get_call();
END;
$$;
REVOKE ALL ON FUNCTION public.make_call(UUID) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.make_call(UUID) TO authenticated;

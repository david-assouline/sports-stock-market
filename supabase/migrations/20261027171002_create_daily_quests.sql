-- Backlog #14: daily quests and the kickoff gift.
--
-- Each local day (the player's game calendar) gets three quests from a fixed
-- list, picked by a hash of player and day so the set never changes once
-- given. Quests that can't be done that day are left out of the draw: "open a
-- team that plays today" needs a game today, "visit a friend" needs someone
-- you follow. Every quest is done once (no counts).
--
-- The server decides what's done:
--   trade       a completed buy or sell today (ledger)
--   gift        today's daily reward opened (seen_at)
--   team-today  record_quest with a team that has a game today
--   friend      record_quest with a player you follow (not blocked)
--   movers      record_quest from the Market tab
-- Finishing all three sets unlocks_at to kickoff of today's featured game
-- (now if there's no game or it already started). The bonus gift is granted
-- lazily by the first sync or quest call after unlocks_at, like weekly
-- challenges: no cron, nothing lost if the player comes back later.
-- 20 finished sets in a calendar month earn that month's collectible quest
-- badge and a 2-share gift.

CREATE TABLE public.game_quests (
  key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  position INTEGER NOT NULL
);
INSERT INTO public.game_quests(key,name,position) VALUES
  ('gift','Open today’s free share',1),
  ('team-today','Open a team that plays today',2),
  ('trade','Make a trade',3),
  ('movers','Check today’s movers on Market',4),
  ('friend','Visit a friend’s profile',5);

CREATE TABLE public.game_quest_days (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  quests TEXT[] NOT NULL CHECK (cardinality(quests)=3),
  done TEXT[] NOT NULL DEFAULT '{}',
  completed_at TIMESTAMPTZ,
  unlocks_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id,day)
);
CREATE INDEX game_quest_days_unlock_idx ON public.game_quest_days(user_id,unlocks_at) WHERE completed_at IS NOT NULL;

-- One collectible per month with 20+ finished sets. Public, like badges.
CREATE TABLE public.game_quest_badges (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  month DATE NOT NULL CHECK (month=date_trunc('month',month)::date),
  sets INTEGER NOT NULL,
  earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id,month)
);

ALTER TABLE public.game_quests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_quest_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_quest_badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY game_quests_read ON public.game_quests FOR SELECT TO authenticated USING (true);
CREATE POLICY game_quest_days_read ON public.game_quest_days FOR SELECT TO authenticated USING (user_id=auth.uid());
CREATE POLICY game_quest_badges_read ON public.game_quest_badges FOR SELECT TO authenticated USING (true);
REVOKE ALL ON public.game_quests,public.game_quest_days,public.game_quest_badges FROM anon,authenticated;
GRANT SELECT ON public.game_quests,public.game_quest_days,public.game_quest_badges TO authenticated;

-- Does this team have a game on this local day?
CREATE OR REPLACE FUNCTION public.team_plays_on(p_team UUID,p_day DATE,p_tz TEXT)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS(SELECT 1 FROM teams t JOIN games g ON g.sport_title=t.sport::text
      AND lower(t.full_name) IN (lower(g.home_team),lower(g.away_team))
    WHERE t.id=p_team AND g.commence_time>=(p_day::timestamp AT TIME ZONE p_tz)
      AND g.commence_time<((p_day+1)::timestamp AT TIME ZONE p_tz))
$$;
REVOKE ALL ON FUNCTION public.team_plays_on(UUID,DATE,TEXT) FROM PUBLIC,anon,authenticated;

-- Assigns today's quests, marks what the ledger proves, completes the set and
-- grants due bonus gifts and monthly badges. Caller holds the player lock.
CREATE OR REPLACE FUNCTION public.game_quest_refresh(p_user UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s game_states%ROWTYPE; today DATE; day_start TIMESTAMPTZ; day_end TIMESTAMPTZ;
  picks TEXT[]; q game_quest_days%ROWTYPE; f game_featured_days%ROWTYPE; row RECORD;
BEGIN
  SELECT * INTO s FROM game_states WHERE user_id=p_user;
  IF NOT FOUND THEN RETURN; END IF;
  today:=(NOW() AT TIME ZONE s.timezone)::date;
  day_start:=today::timestamp AT TIME ZONE s.timezone;
  day_end:=(today+1)::timestamp AT TIME ZONE s.timezone;
  IF NOT EXISTS(SELECT 1 FROM game_quest_days WHERE user_id=p_user AND day=today) THEN
    SELECT array_agg(k.key ORDER BY md5(p_user::text||today::text||k.key)) INTO picks FROM game_quests k
    WHERE k.key NOT IN ('team-today','friend')
      OR (k.key='team-today' AND EXISTS(SELECT 1 FROM games g WHERE g.commence_time>=day_start AND g.commence_time<day_end
        AND EXISTS(SELECT 1 FROM teams t JOIN sport_settings ss ON ss.sport=t.sport AND ss.is_active
          WHERE t.sport::text=g.sport_title AND lower(t.full_name) IN (lower(g.home_team),lower(g.away_team)))))
      OR (k.key='friend' AND EXISTS(SELECT 1 FROM follows fo WHERE fo.follower_id=p_user AND fo.followee_id<>p_user
        AND NOT EXISTS(SELECT 1 FROM player_blocks b WHERE (b.blocker_id=p_user AND b.blocked_id=fo.followee_id)
          OR (b.blocker_id=fo.followee_id AND b.blocked_id=p_user))));
    INSERT INTO game_quest_days(user_id,day,quests) VALUES(p_user,today,picks[1:3]) ON CONFLICT DO NOTHING;
  END IF;
  SELECT * INTO q FROM game_quest_days WHERE user_id=p_user AND day=today FOR UPDATE;
  UPDATE game_quest_days SET done=q.done||ARRAY(SELECT k FROM unnest(q.quests) k WHERE NOT k=ANY(q.done) AND (
      (k='trade' AND EXISTS(SELECT 1 FROM transactions WHERE user_id=p_user AND type IN ('BUY','SELL') AND status='COMPLETED'
        AND created_at>=day_start AND created_at<day_end))
      OR (k='gift' AND EXISTS(SELECT 1 FROM game_rewards WHERE user_id=p_user AND key='daily:'||today AND seen_at IS NOT NULL))))
  WHERE user_id=p_user AND day=today RETURNING * INTO q;
  IF q.completed_at IS NULL AND q.quests<@q.done THEN
    f:=game_featured(today);
    UPDATE game_quest_days SET completed_at=NOW(),
      unlocks_at=LEAST(NOW()+INTERVAL '24 hours',GREATEST(NOW(),COALESCE(f.kickoff,NOW())))
    WHERE user_id=p_user AND day=today;
  END IF;
  FOR row IN SELECT d.day FROM game_quest_days d WHERE d.user_id=p_user AND d.completed_at IS NOT NULL AND d.unlocks_at<=NOW()
    AND NOT EXISTS(SELECT 1 FROM game_rewards r WHERE r.user_id=p_user AND r.key='quest:'||d.day) ORDER BY d.day LOOP
    IF NOT grant_share_opening(p_user,'quest:'||row.day,'quest','Daily quests',1) THEN
      PERFORM award_game_reward(p_user,'quest:'||row.day,'quest','Daily quests',10,'You finished the day’s quests.');
    END IF;
  END LOOP;
  FOR row IN SELECT date_trunc('month',d.day)::date AS month,count(*)::int AS sets FROM game_quest_days d
    WHERE d.user_id=p_user AND d.completed_at IS NOT NULL GROUP BY 1 HAVING count(*)>=20 LOOP
    INSERT INTO game_quest_badges(user_id,month,sets) VALUES(p_user,row.month,row.sets)
    ON CONFLICT(user_id,month) DO UPDATE SET sets=EXCLUDED.sets;
    PERFORM award_share_openings(p_user,'quest-month:'||to_char(row.month,'YYYY-MM'),'quest',
      to_char(row.month,'FMMonth')||' quest badge',2,100,'20 daily quest sets in '||to_char(row.month,'FMMonth')||'.');
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.game_quest_refresh(UUID) FROM PUBLIC,anon,authenticated;

-- Quests the app reports (a screen was opened). The server checks the claim
-- against its own data and only marks quests in today's set.
CREATE OR REPLACE FUNCTION public.record_quest(p_quest TEXT,p_ref UUID DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid(); s game_states%ROWTYPE; today DATE; ok BOOLEAN:=false;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.'; END IF;
  PERFORM 1 FROM users WHERE id=uid FOR UPDATE;
  SELECT * INTO s FROM game_states WHERE user_id=uid;
  IF NOT FOUND THEN RETURN NULL; END IF;
  today:=(NOW() AT TIME ZONE s.timezone)::date;
  PERFORM game_quest_refresh(uid);
  IF p_quest='movers' THEN ok:=true;
  ELSIF p_quest='team-today' THEN ok:=p_ref IS NOT NULL AND team_plays_on(p_ref,today,s.timezone);
  ELSIF p_quest='friend' THEN
    ok:=p_ref IS NOT NULL AND p_ref<>uid AND EXISTS(SELECT 1 FROM follows WHERE follower_id=uid AND followee_id=p_ref)
      AND NOT EXISTS(SELECT 1 FROM player_blocks b WHERE (b.blocker_id=uid AND b.blocked_id=p_ref) OR (b.blocker_id=p_ref AND b.blocked_id=uid));
  END IF;
  IF ok THEN
    UPDATE game_quest_days SET done=done||p_quest
    WHERE user_id=uid AND day=today AND p_quest=ANY(quests) AND NOT p_quest=ANY(done);
    IF FOUND THEN PERFORM game_quest_refresh(uid); END IF;
  END IF;
  RETURN get_game_layer();
END;
$$;
REVOKE ALL ON FUNCTION public.record_quest(TEXT,UUID) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_quest(TEXT,UUID) TO authenticated;

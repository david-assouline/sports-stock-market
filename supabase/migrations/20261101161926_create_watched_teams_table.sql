-- Watchlist and price alerts. Players star teams (up to 20) and can set one
-- target price per team; the hourly push job alerts them when a watched team
-- hits its target or moves 10%+ in a day. Writes go through RPCs; players read
-- their own rows.
CREATE TABLE public.watched_teams (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Alert once the price reaches target_price: from below when target_above,
  -- from above otherwise. Cleared when the alert goes out.
  target_price NUMERIC(10,2) CHECK (target_price > 0),
  target_above BOOLEAN,
  target_set_at TIMESTAMPTZ,
  -- The player's local day of the last 10% move alert for this team.
  move_alert_day DATE,
  PRIMARY KEY (user_id, team_id),
  CHECK ((target_price IS NULL) = (target_above IS NULL))
);
CREATE INDEX idx_watched_teams_team ON public.watched_teams(team_id);
CREATE INDEX idx_watched_teams_target ON public.watched_teams(team_id)
  WHERE target_price IS NOT NULL;

ALTER TABLE public.watched_teams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players read their watchlist" ON public.watched_teams
  FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.watch_team(p_team UUID, p_on BOOLEAN)
 RETURNS JSONB
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid UUID := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  IF NOT p_on THEN
    DELETE FROM watched_teams WHERE user_id = uid AND team_id = p_team;
    RETURN jsonb_build_object('watching', false);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM teams WHERE id = p_team) THEN
    RAISE EXCEPTION 'Team not found.' USING ERRCODE='P0001';
  END IF;
  PERFORM 1 FROM users WHERE id = uid FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM watched_teams WHERE user_id = uid AND team_id = p_team)
    AND (SELECT count(*) FROM watched_teams WHERE user_id = uid) >= 20 THEN
    RAISE EXCEPTION 'You can watch up to 20 teams.' USING ERRCODE='P0001';
  END IF;
  INSERT INTO watched_teams(user_id, team_id) VALUES (uid, p_team)
  ON CONFLICT DO NOTHING;
  RETURN jsonb_build_object('watching', true);
END;
$function$;

-- Sets (or with NULL clears) the team's price alert, watching it if needed.
-- The direction comes from today's price, so the alert means "reaches".
CREATE OR REPLACE FUNCTION public.set_price_alert(p_team UUID, p_target NUMERIC)
 RETURNS JSONB
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid UUID := auth.uid(); v_price NUMERIC; v_target NUMERIC := round(p_target, 2);
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  IF p_target IS NULL THEN
    UPDATE watched_teams SET target_price = NULL, target_above = NULL, target_set_at = NULL
    WHERE user_id = uid AND team_id = p_team;
    RETURN jsonb_build_object('target_price', NULL);
  END IF;
  SELECT current_price INTO v_price FROM team_prices WHERE team_id = p_team;
  IF v_price IS NULL THEN RAISE EXCEPTION 'Team not found.' USING ERRCODE='P0001'; END IF;
  IF v_target < 0.01 OR v_target > 100 THEN
    RAISE EXCEPTION 'Pick a price between 0.01 and 100.' USING ERRCODE='P0001';
  END IF;
  IF v_target = round(v_price, 2) THEN
    RAISE EXCEPTION 'Pick a price above or below today''s.' USING ERRCODE='P0001';
  END IF;
  PERFORM watch_team(p_team, true);
  UPDATE watched_teams
  SET target_price = v_target, target_above = v_target > v_price, target_set_at = NOW()
  WHERE user_id = uid AND team_id = p_team;
  RETURN jsonb_build_object('target_price', v_target, 'target_above', v_target > v_price);
END;
$function$;

REVOKE ALL ON FUNCTION public.watch_team(UUID, BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_price_alert(UUID, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.watch_team(UUID, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_price_alert(UUID, NUMERIC) TO authenticated;

-- Price alerts skip the one-push-a-day cap (they have their own, in the
-- planner), so the cap now covers every other kind. 'recap' is the weekly
-- recap push.
ALTER TABLE public.push_log DROP CONSTRAINT push_log_kind_check;
ALTER TABLE public.push_log ADD CONSTRAINT push_log_kind_check CHECK (kind IN
  ('game_result', 'gift', 'streak', 'leaderboard', 'paused', 'payout', 'price_alert', 'recap'));
ALTER TABLE public.push_log DROP CONSTRAINT push_log_user_id_local_day_key;
CREATE UNIQUE INDEX push_log_user_id_local_day_key ON public.push_log(user_id, local_day)
  WHERE kind <> 'price_alert';

-- Players with push tokens and a triggered watch: a target reached, or a move
-- of 10%+ against the same day-ago price get_market uses. The planner applies
-- quiet hours, the daily cap and the per-day move de-duplication (it knows the
-- player's local day). Service role only.
CREATE OR REPLACE FUNCTION public.get_price_alert_candidates(p_now TIMESTAMPTZ DEFAULT NOW())
 RETURNS JSONB
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_result JSONB;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Service role required';
  END IF;

  WITH triggers AS MATERIALIZED (
    SELECT w.user_id, jsonb_build_object(
      'team_id', t.id,
      'team_name', t.team_name,
      'price', tp.current_price,
      'prev_price', prev.price,
      'target_price', w.target_price,
      'target_above', w.target_above,
      'target_hit', w.target_price IS NOT NULL AND (
        (w.target_above AND tp.current_price >= w.target_price) OR
        (NOT w.target_above AND tp.current_price <= w.target_price)),
      'move_alert_day', w.move_alert_day
    ) AS trigger
    FROM watched_teams w
    JOIN teams t ON t.id = w.team_id
    JOIN team_prices tp ON tp.team_id = t.id
    JOIN sport_settings ss ON ss.sport = t.sport AND ss.is_active
    LEFT JOIN LATERAL (
      SELECT h.price FROM team_price_history h
      WHERE h.team_id = t.id
        AND h.timestamp <= p_now - INTERVAL '1 day'
        AND h.timestamp >= p_now - INTERVAL '3 days'
      ORDER BY h.timestamp DESC LIMIT 1
    ) prev ON true
    WHERE EXISTS (SELECT 1 FROM push_tokens pt WHERE pt.user_id = w.user_id)
      AND (
        (w.target_price IS NOT NULL AND (
          (w.target_above AND tp.current_price >= w.target_price) OR
          (NOT w.target_above AND tp.current_price <= w.target_price)))
        OR (prev.price > 0 AND tp.current_price >= 0.5
          AND abs(tp.current_price / prev.price - 1) >= 0.10)
      )
  )
  SELECT COALESCE(jsonb_agg(x.payload ORDER BY x.user_id), '[]'::jsonb)
  INTO v_result
  FROM (
    SELECT tr.user_id, jsonb_build_object(
      'user_id', tr.user_id,
      'timezone', gs.timezone,
      'last_open_at', lo.last_open_at,
      'tokens', (
        SELECT COALESCE(jsonb_agg(jsonb_build_object('token', pt.token, 'platform', pt.platform)
          ORDER BY pt.last_seen_at DESC), '[]'::jsonb)
        FROM push_tokens pt WHERE pt.user_id = tr.user_id
      ),
      -- Same window as get_push_candidates, for the stop rule and the cap.
      'history', (
        SELECT COALESCE(jsonb_agg(jsonb_build_object(
          'id', pl.id, 'kind', pl.kind, 'ref', pl.ref, 'status', pl.status,
          'local_day', pl.local_day, 'sent_at', pl.sent_at, 'opened_at', pl.opened_at
        ) ORDER BY pl.sent_at), '[]'::jsonb)
        FROM push_log pl
        WHERE pl.user_id = tr.user_id
          AND pl.sent_at >= GREATEST(
            LEAST(COALESCE(lo.last_open_at, p_now - INTERVAL '365 days'), p_now - INTERVAL '8 days'),
            p_now - INTERVAL '365 days')
      ),
      'triggers', jsonb_agg(tr.trigger)
    ) AS payload
    FROM triggers tr
    LEFT JOIN game_states gs ON gs.user_id = tr.user_id
    CROSS JOIN LATERAL (
      SELECT GREATEST(
        (SELECT max(pt.last_seen_at) FROM push_tokens pt WHERE pt.user_id = tr.user_id),
        (SELECT max(v.created_at) FROM game_visits v WHERE v.user_id = tr.user_id),
        (SELECT max(pl.opened_at) FROM push_log pl WHERE pl.user_id = tr.user_id)
      ) AS last_open_at
    ) lo
    GROUP BY tr.user_id, gs.timezone, lo.last_open_at
  ) x;

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_price_alert_candidates(TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_price_alert_candidates(TIMESTAMPTZ) TO service_role;

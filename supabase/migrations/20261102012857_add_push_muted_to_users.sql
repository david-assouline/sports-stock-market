-- Per-kind push switches. users.push_muted holds the push kinds a player
-- turned off in Profile → Notifications; both push jobs skip them. The push
-- history window grows to 30 days so the planner can rest kinds a player
-- never opens.
ALTER TABLE public.users ADD COLUMN push_muted TEXT[] NOT NULL DEFAULT '{}'
  CHECK (push_muted <@ ARRAY['game_result', 'gift', 'streak', 'leaderboard', 'payout', 'price_alert', 'recap', 'season_open', 'duel']::text[]);

CREATE OR REPLACE FUNCTION public.get_push_settings()
RETURNS TEXT[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT push_muted FROM users WHERE id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION public.set_push_muted(p_kinds TEXT[])
RETURNS TEXT[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_kinds TEXT[];
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to change notifications.'; END IF;
  SELECT COALESCE(array_agg(DISTINCT k ORDER BY k), '{}') INTO v_kinds FROM unnest(COALESCE(p_kinds, '{}')) k;
  IF NOT v_kinds <@ ARRAY['game_result', 'gift', 'streak', 'leaderboard', 'payout', 'price_alert', 'recap', 'season_open', 'duel']::text[] THEN
    RAISE EXCEPTION 'Unknown notification type.';
  END IF;
  UPDATE users SET push_muted = v_kinds WHERE id = auth.uid();
  RETURN v_kinds;
END;
$$;

REVOKE ALL ON FUNCTION public.get_push_settings() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_push_muted(TEXT[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_push_settings() TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_push_muted(TEXT[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_push_candidates(p_now timestamp with time zone DEFAULT now(), p_after uuid DEFAULT NULL::uuid, p_limit integer DEFAULT 200, p_all_players boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_result JSONB;
  -- Same weekly window as get_leaderboard(p_period => 'week').
  v_week_start TIMESTAMPTZ :=
    date_trunc('week', p_now AT TIME ZONE 'America/New_York') AT TIME ZONE 'America/New_York';
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Service role required';
  END IF;

  WITH targets AS MATERIALIZED (
    SELECT u.id
    FROM users u
    WHERE (p_after IS NULL OR u.id > p_after)
      AND (
        EXISTS (SELECT 1 FROM push_tokens pt WHERE pt.user_id = u.id)
        OR (p_all_players AND NOT EXISTS (SELECT 1 FROM house_accounts ha WHERE ha.user_id = u.id))
      )
    ORDER BY u.id
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 200), 1), 500)
  ),
  pool AS MATERIALIZED (
    SELECT id FROM targets
    UNION
    SELECT f.followee_id FROM follows f JOIN targets t ON t.id = f.follower_id
  ),
  weekly AS MATERIALIZED (
    SELECT
      p.id,
      cur.now_value,
      b.base,
      COALESCE(prev.prev_value, b.base) AS prev_value
    FROM pool p
    JOIN users u ON u.id = p.id
    CROSS JOIN LATERAL (
      SELECT u.balance + COALESCE((
        SELECT SUM(h.quantity * tp.current_price)
        FROM holdings h JOIN team_prices tp ON tp.team_id = h.team_id
        WHERE h.user_id = p.id
      ), 0) AS now_value
    ) cur
    CROSS JOIN LATERAL (
      SELECT COALESCE(
        (SELECT ph.total_value FROM portfolio_history ph
          WHERE ph.user_id = p.id AND ph.snapshot_at <= v_week_start
          ORDER BY ph.snapshot_at DESC LIMIT 1),
        (SELECT ph.total_value FROM portfolio_history ph
          WHERE ph.user_id = p.id AND ph.snapshot_at > v_week_start AND ph.snapshot_at <= p_now
          ORDER BY ph.snapshot_at ASC LIMIT 1),
        u.deposits
      ) AS base
    ) b
    -- "Before": the latest daily snapshot this week, so a pass means the
    -- followee moved ahead since that snapshot.
    LEFT JOIN LATERAL (
      SELECT ph.total_value AS prev_value FROM portfolio_history ph
      WHERE ph.user_id = p.id AND ph.snapshot_at > v_week_start AND ph.snapshot_at <= p_now
      ORDER BY ph.snapshot_at DESC LIMIT 1
    ) prev ON true
  ),
  gains AS MATERIALIZED (
    SELECT
      id,
      CASE WHEN base > 0 THEN round((now_value - base) / base * 100, 2) ELSE 0 END AS gain_now,
      CASE WHEN base > 0 THEN round((prev_value - base) / base * 100, 2) ELSE 0 END AS gain_prev
    FROM weekly
  )
  SELECT COALESCE(jsonb_agg(x.payload ORDER BY x.id), '[]'::jsonb)
  INTO v_result
  FROM (
    SELECT
      t.id,
      jsonb_build_object(
        'user_id', t.id,
        'muted', (SELECT to_jsonb(mu.push_muted) FROM users mu WHERE mu.id = t.id),
        'timezone', gs.timezone,
        'streak', COALESCE(gs.streak, 0),
        'freezes', COALESCE(gs.freezes, 0),
        'last_open_date', gs.last_open_date,
        'last_open_at', lo.last_open_at,
        'tokens', (
          SELECT COALESCE(jsonb_agg(jsonb_build_object('token', pt.token, 'platform', pt.platform)
            ORDER BY pt.last_seen_at DESC), '[]'::jsonb)
          FROM push_tokens pt WHERE pt.user_id = t.id
        ),
        -- Everything since the last open (bounded by the stop rule) and at
        -- least the last 30 days, for caps, de-duplication, the stop rule and
        -- resting kinds the player never opens.
        'history', (
          SELECT COALESCE(jsonb_agg(jsonb_build_object(
            'id', pl.id, 'kind', pl.kind, 'ref', pl.ref, 'status', pl.status,
            'local_day', pl.local_day, 'sent_at', pl.sent_at, 'opened_at', pl.opened_at
          ) ORDER BY pl.sent_at), '[]'::jsonb)
          FROM push_log pl
          WHERE pl.user_id = t.id
            AND pl.sent_at >= GREATEST(
              LEAST(COALESCE(lo.last_open_at, p_now - INTERVAL '365 days'), p_now - INTERVAL '30 days'),
              p_now - INTERVAL '365 days'
            )
        ),
        'gifts', (
          SELECT jsonb_build_object(
            'count', count(*),
            'latest_id', (array_agg(r.id ORDER BY r.created_at DESC, r.id DESC))[1],
            'latest_at', max(r.created_at)
          )
          FROM game_rewards r
          WHERE r.user_id = t.id AND r.share IS NOT NULL
            AND r.claimed_at IS NOT NULL AND r.seen_at IS NULL
        ),
        -- Held teams whose latest completed game started in the last 36 hours,
        -- with the price just before the game and the price now. Only shares
        -- bought before the game count, and only once prices have updated.
        'game_moves', (
          SELECT COALESCE(jsonb_agg(jsonb_build_object(
            'team_id', tm.id,
            'team_name', tm.team_name,
            'full_name', tm.full_name,
            'sport', tm.sport,
            'game_id', g.id,
            'commence_time', g.commence_time,
            'team_score', g.team_score,
            'opponent_score', g.opponent_score,
            'opponent_name', COALESCE(o.team_name, g.opponent_full),
            'quantity', h.quantity,
            'price_before', pb.price,
            'price_now', tp.current_price
          ) ORDER BY g.commence_time DESC, tm.id), '[]'::jsonb)
          FROM holdings h
          JOIN teams tm ON tm.id = h.team_id
          JOIN team_prices tp ON tp.team_id = tm.id
          CROSS JOIN LATERAL (
            SELECT
              game.id,
              game.commence_time,
              sides.opponent_full,
              (SELECT (s ->> 'score')::INTEGER FROM jsonb_array_elements(sides.scores) s
                WHERE lower(s ->> 'name') = lower(tm.full_name) AND s ->> 'score' ~ '^[0-9]+$'
                LIMIT 1) AS team_score,
              (SELECT (s ->> 'score')::INTEGER FROM jsonb_array_elements(sides.scores) s
                WHERE lower(s ->> 'name') = lower(sides.opponent_full) AND s ->> 'score' ~ '^[0-9]+$'
                LIMIT 1) AS opponent_score
            FROM games game
            CROSS JOIN LATERAL (
              SELECT
                CASE WHEN lower(game.home_team) = lower(tm.full_name)
                  THEN game.away_team ELSE game.home_team END AS opponent_full,
                CASE WHEN jsonb_typeof(game.scores) = 'array'
                  THEN game.scores ELSE '[]'::jsonb END AS scores
            ) sides
            WHERE game.completed
              AND game.sport_title = tm.sport::TEXT
              AND game.commence_time BETWEEN p_now - INTERVAL '36 hours' AND p_now
              AND (lower(game.home_team) = lower(tm.full_name) OR lower(game.away_team) = lower(tm.full_name))
            ORDER BY game.commence_time DESC, game.id DESC
            LIMIT 1
          ) g
          LEFT JOIN teams o ON lower(o.full_name) = lower(g.opponent_full) AND o.sport = tm.sport
          JOIN LATERAL (
            SELECT ph.price FROM team_price_history ph
            WHERE ph.team_id = tm.id AND ph.timestamp <= g.commence_time
            ORDER BY ph.timestamp DESC LIMIT 1
          ) pb ON true
          WHERE h.user_id = t.id
            AND h.quantity > 0
            AND h.first_purchased_at < g.commence_time
            AND tp.last_updated > g.commence_time
            AND g.team_score IS NOT NULL
            AND g.opponent_score IS NOT NULL
        ),
        -- Season payouts settled for this player in the last 7 days.
        'payouts', (
          SELECT COALESCE(jsonb_agg(s.payout ORDER BY s.completed_at DESC), '[]'::jsonb)
          FROM (
            SELECT sp.completed_at, jsonb_build_object(
              'payout_id', sp.id,
              'sport', sp.sport,
              'champion_name', ct.team_name,
              'champion_shares', COALESCE(sum(tx.quantity) FILTER (WHERE tx.type = 'CHAMPIONSHIP'), 0),
              'amount', COALESCE(sum(tx.amount), 0),
              'retired_teams', COALESCE(
                to_jsonb(array_agg(DISTINCT tt.team_name) FILTER (WHERE tx.type = 'EXPIRY')),
                '[]'::jsonb)
            ) AS payout
            FROM season_payouts sp
            JOIN teams ct ON ct.id = sp.champion_team_id
            JOIN transactions tx ON tx.season_payout_id = sp.id AND tx.user_id = t.id
              AND tx.status = 'COMPLETED'
            JOIN teams tt ON tt.id = tx.team_id
            WHERE sp.status = 'COMPLETED'
              AND sp.completed_at BETWEEN p_now - INTERVAL '7 days' AND p_now
            GROUP BY sp.id, sp.sport, sp.completed_at, ct.team_name
          ) s
        ),
        -- Last full week's portfolio change, for the Monday recap push. Only
        -- once this Monday's snapshot exists, so the numbers are final.
        'recap', (
          SELECT jsonb_build_object(
            'week', (v_week_start AT TIME ZONE 'America/New_York')::date - 7,
            'start_value', ws.total_value,
            'end_value', we.total_value)
          FROM portfolio_history we
          JOIN LATERAL (
            SELECT ph.total_value FROM portfolio_history ph
            WHERE ph.user_id = t.id
              AND ph.snapshot_day <= (v_week_start AT TIME ZONE 'America/New_York')::date - 7
            ORDER BY ph.snapshot_day DESC LIMIT 1
          ) ws ON true
          WHERE we.user_id = t.id
            AND we.snapshot_day = (v_week_start AT TIME ZONE 'America/New_York')::date
        ),
        'week_start', v_week_start,
        'weekly_gain', me.gain_now,
        'weekly_gain_prev', me.gain_prev,
        -- Followed players who were behind at the last snapshot and are ahead now.
        'passed_by', (
          SELECT COALESCE(jsonb_agg(jsonb_build_object(
            'user_id', f.followee_id,
            'username', public_username(fu.username),
            'gain_now', fg.gain_now,
            'gain_prev', fg.gain_prev
          ) ORDER BY fg.gain_now DESC, f.followee_id), '[]'::jsonb)
          FROM follows f
          JOIN gains fg ON fg.id = f.followee_id
          JOIN users fu ON fu.id = f.followee_id
          WHERE f.follower_id = t.id
            AND me.gain_now IS NOT NULL
            AND fg.gain_now > me.gain_now
            AND fg.gain_prev < me.gain_prev
        )
      ) AS payload
    FROM targets t
    LEFT JOIN game_states gs ON gs.user_id = t.id
    LEFT JOIN gains me ON me.id = t.id
    CROSS JOIN LATERAL (
      SELECT GREATEST(
        (SELECT max(pt.last_seen_at) FROM push_tokens pt WHERE pt.user_id = t.id),
        (SELECT max(v.created_at) FROM game_visits v WHERE v.user_id = t.id),
        (SELECT max(pl.opened_at) FROM push_log pl WHERE pl.user_id = t.id)
      ) AS last_open_at
    ) lo
  ) x;

  RETURN v_result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_price_alert_candidates(p_now timestamp with time zone DEFAULT now())
 RETURNS jsonb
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
      -- Price alerts switched off in the app's notification settings.
      AND NOT EXISTS (SELECT 1 FROM users mu WHERE mu.id = w.user_id AND 'price_alert' = ANY(mu.push_muted))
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

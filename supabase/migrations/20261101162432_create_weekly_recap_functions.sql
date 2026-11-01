-- Weekly recap: last week's portfolio change, best and worst team, rank move
-- and Call it record, for the app's /recap screen and a Monday push.

-- A team's price at a moment. Each history row is a price and when it was
-- set (pricing writes the old price with its old timestamp), so the price at
-- `p_at` is the newest row at or before it, or the current price once that
-- was set by then.
CREATE OR REPLACE FUNCTION public.price_at(p_team UUID, p_at TIMESTAMPTZ)
 RETURNS NUMERIC
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT CASE
    WHEN tp.last_updated <= p_at THEN tp.current_price
    ELSE (SELECT h.price FROM team_price_history h
          WHERE h.team_id = p_team AND h.timestamp <= p_at
          ORDER BY h.timestamp DESC LIMIT 1)
  END
  FROM team_prices tp WHERE tp.team_id = p_team
$function$;
REVOKE ALL ON FUNCTION public.price_at(UUID, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;

-- The signed-in player's last full week, Monday to Monday in New York (the
-- leaderboard's week). Values come from the daily snapshots (06:10 UTC, so
-- Monday's holds Sunday night's close). NULL before the player has one.
CREATE OR REPLACE FUNCTION public.get_weekly_recap()
 RETURNS JSONB
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  uid UUID := auth.uid();
  v_end DATE := (date_trunc('week', NOW() AT TIME ZONE 'America/New_York'))::date;
  v_start DATE := v_end - 7;
  s portfolio_history%ROWTYPE;
  e portfolio_history%ROWTYPE;
  v_teams JSONB;
  v_calls JSONB;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;

  SELECT * INTO e FROM portfolio_history
  WHERE user_id = uid AND snapshot_day <= v_end AND snapshot_day > v_start
  ORDER BY snapshot_day DESC LIMIT 1;
  IF e.id IS NULL THEN RETURN NULL; END IF;
  -- The week's opening value, or the first one this week for a new player.
  SELECT * INTO s FROM portfolio_history
  WHERE user_id = uid AND snapshot_day <= v_start
  ORDER BY snapshot_day DESC LIMIT 1;
  IF s.id IS NULL THEN
    SELECT * INTO s FROM portfolio_history
    WHERE user_id = uid AND snapshot_day > v_start
    ORDER BY snapshot_day ASC LIMIT 1;
  END IF;

  -- Teams held at the week's end, by how much their price move made or cost.
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'team_id', x.team_id, 'team_name', x.team_name,
      'move', round(x.value * (1 - x.p0 / x.p1), 2),
      'pct', round((x.p1 / x.p0 - 1) * 100, 1)
    ) ORDER BY x.value * (1 - x.p0 / x.p1) DESC), '[]'::jsonb)
  INTO v_teams
  FROM (
    SELECT (b ->> 'team_id')::uuid AS team_id, t.team_name,
      (b ->> 'value')::numeric AS value,
      price_at((b ->> 'team_id')::uuid, s.snapshot_at) AS p0,
      price_at((b ->> 'team_id')::uuid, e.snapshot_at) AS p1
    FROM jsonb_array_elements(COALESCE(e.breakdown, '[]'::jsonb)) b
    JOIN teams t ON t.id = (b ->> 'team_id')::uuid
    WHERE (b ->> 'value')::numeric > 0
  ) x
  WHERE x.p0 > 0 AND x.p1 > 0;

  PERFORM call_settle(uid);
  SELECT jsonb_build_object(
    'wins', count(*) FILTER (WHERE c.result = 'win'),
    'losses', count(*) FILTER (WHERE c.result = 'loss'))
  INTO v_calls
  FROM calls c WHERE c.user_id = uid AND c.day >= v_start AND c.day < v_end;

  RETURN jsonb_build_object(
    'week_start', v_start,
    'week_end', v_end - 1,
    'start_value', s.total_value,
    'end_value', e.total_value,
    'change', e.total_value - s.total_value,
    'change_pct', CASE WHEN s.total_value > 0
      THEN round((e.total_value - s.total_value) / s.total_value * 100, 2) END,
    'best', (SELECT t FROM jsonb_array_elements(v_teams) t
             WHERE (t ->> 'move')::numeric > 0 LIMIT 1),
    'worst', (SELECT t FROM jsonb_array_elements(v_teams) WITH ORDINALITY AS a(t, i)
              WHERE (t ->> 'move')::numeric < 0 ORDER BY i DESC LIMIT 1),
    -- Rank by portfolio value among everyone with a snapshot that day.
    'rank_start', (SELECT 1 + count(*) FROM portfolio_history p
                   WHERE p.snapshot_day = s.snapshot_day AND p.total_value > s.total_value),
    'rank_end', (SELECT 1 + count(*) FROM portfolio_history p
                 WHERE p.snapshot_day = e.snapshot_day AND p.total_value > e.total_value),
    'players', (SELECT count(*) FROM portfolio_history p WHERE p.snapshot_day = e.snapshot_day),
    'calls', v_calls
  );
END;
$function$;
REVOKE ALL ON FUNCTION public.get_weekly_recap() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_weekly_recap() TO authenticated;

-- get_push_candidates: the live definition plus the 'recap' field.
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
        -- least the last 8 days, for caps, de-duplication and the stop rule.
        'history', (
          SELECT COALESCE(jsonb_agg(jsonb_build_object(
            'id', pl.id, 'kind', pl.kind, 'ref', pl.ref, 'status', pl.status,
            'local_day', pl.local_day, 'sent_at', pl.sent_at, 'opened_at', pl.opened_at
          ) ORDER BY pl.sent_at), '[]'::jsonb)
          FROM push_log pl
          WHERE pl.user_id = t.id
            AND pl.sent_at >= GREATEST(
              LEAST(COALESCE(lo.last_open_at, p_now - INTERVAL '365 days'), p_now - INTERVAL '8 days'),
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

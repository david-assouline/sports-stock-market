-- Weekly head-to-head between friends (players who follow each other).
-- Bragging rights only: no coins change hands. A duel is for one New York
-- week (Monday to Monday, like the weekly leaderboard); each side is scored
-- by its portfolio's % change from the moment the duel was accepted to the
-- week's end. Finished weeks are settled when either player next reads them.
CREATE TABLE public.duels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  week_start DATE NOT NULL,
  challenger_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  opponent_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'declined', 'expired', 'settled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at TIMESTAMPTZ,
  challenger_base NUMERIC,
  opponent_base NUMERIC,
  challenger_end NUMERIC,
  opponent_end NUMERIC,
  winner_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  settled_at TIMESTAMPTZ,
  CHECK (challenger_id <> opponent_id)
);
-- One live duel per pair per week (a declined or expired one can be retried).
CREATE UNIQUE INDEX duels_pair_week_key ON public.duels (
  week_start, LEAST(challenger_id, opponent_id), GREATEST(challenger_id, opponent_id)
) WHERE status IN ('pending', 'accepted', 'settled');
CREATE INDEX idx_duels_challenger ON public.duels(challenger_id, week_start);
CREATE INDEX idx_duels_opponent ON public.duels(opponent_id, week_start);
ALTER TABLE public.duels ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see their own duels" ON public.duels
  FOR SELECT TO authenticated USING (auth.uid() IN (challenger_id, opponent_id));

-- Monday (New York) of the week containing p_at, and that week's end.
CREATE OR REPLACE FUNCTION public.duel_week(p_at TIMESTAMPTZ DEFAULT now())
RETURNS DATE LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT date_trunc('week', p_at AT TIME ZONE 'America/New_York')::date
$$;
CREATE OR REPLACE FUNCTION public.duel_week_end(p_week DATE)
RETURNS TIMESTAMPTZ LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT (p_week + 7)::timestamp AT TIME ZONE 'America/New_York'
$$;

-- A player's value at a finished week's end: the last daily snapshot before
-- it, if that came after the duel started; otherwise no change from the base.
CREATE OR REPLACE FUNCTION public.duel_end_value(p_user UUID, p_week DATE, p_since TIMESTAMPTZ, p_base NUMERIC)
RETURNS NUMERIC LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT COALESCE((
    SELECT ph.total_value FROM portfolio_history ph
    WHERE ph.user_id = p_user AND ph.snapshot_at <= duel_week_end(p_week) AND ph.snapshot_at > p_since
    ORDER BY ph.snapshot_at DESC LIMIT 1
  ), p_base)
$$;

CREATE OR REPLACE FUNCTION public.duel_pct(p_value NUMERIC, p_base NUMERIC)
RETURNS NUMERIC LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE WHEN p_base > 0 THEN round((p_value - p_base) / p_base * 100, 2) ELSE 0 END
$$;

-- Settles a player's finished duels and expires unanswered ones.
CREATE OR REPLACE FUNCTION public.settle_duels(p_user UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE d duels%ROWTYPE; c_end NUMERIC; o_end NUMERIC;
BEGIN
  UPDATE duels SET status = 'expired'
  WHERE status = 'pending' AND p_user IN (challenger_id, opponent_id)
    AND duel_week_end(week_start) <= now();
  FOR d IN SELECT * FROM duels
    WHERE status = 'accepted' AND p_user IN (challenger_id, opponent_id)
      AND duel_week_end(week_start) <= now()
    FOR UPDATE
  LOOP
    c_end := duel_end_value(d.challenger_id, d.week_start, d.responded_at, d.challenger_base);
    o_end := duel_end_value(d.opponent_id, d.week_start, d.responded_at, d.opponent_base);
    UPDATE duels SET status = 'settled', settled_at = now(),
      challenger_end = c_end, opponent_end = o_end,
      winner_id = CASE
        WHEN duel_pct(c_end, d.challenger_base) > duel_pct(o_end, d.opponent_base) THEN d.challenger_id
        WHEN duel_pct(c_end, d.challenger_base) < duel_pct(o_end, d.opponent_base) THEN d.opponent_id
      END
    WHERE id = d.id;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.challenge_friend(p_user UUID)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_me UUID := auth.uid(); v_week DATE := duel_week(); v_id UUID;
BEGIN
  IF v_me IS NULL THEN RAISE EXCEPTION 'Sign in to challenge a friend.'; END IF;
  IF NOT are_mutual_friends(v_me, p_user, 0) THEN
    RAISE EXCEPTION 'You can challenge friends who follow you back.';
  END IF;
  IF (SELECT count(*) FROM duels WHERE challenger_id = v_me AND week_start = v_week
      AND status IN ('pending', 'accepted')) >= 5 THEN
    RAISE EXCEPTION 'You have 5 challenges this week already.';
  END IF;
  IF EXISTS (SELECT 1 FROM duels WHERE week_start = v_week
      AND status IN ('pending', 'accepted', 'settled')
      AND LEAST(challenger_id, opponent_id) = LEAST(v_me, p_user)
      AND GREATEST(challenger_id, opponent_id) = GREATEST(v_me, p_user)) THEN
    RAISE EXCEPTION 'You two already have a head-to-head this week.';
  END IF;
  INSERT INTO duels(week_start, challenger_id, opponent_id) VALUES (v_week, v_me, p_user)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_duel(p_duel UUID, p_accept BOOLEAN)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_me UUID := auth.uid(); d duels%ROWTYPE;
BEGIN
  IF v_me IS NULL THEN RAISE EXCEPTION 'Sign in to answer a challenge.'; END IF;
  SELECT * INTO d FROM duels WHERE id = p_duel AND opponent_id = v_me FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'That challenge is gone.'; END IF;
  IF d.status <> 'pending' OR duel_week_end(d.week_start) <= now() THEN
    RAISE EXCEPTION 'That challenge has already been answered or has ended.';
  END IF;
  IF p_accept THEN
    UPDATE duels SET status = 'accepted', responded_at = now(),
      challenger_base = portfolio_value_now(d.challenger_id),
      opponent_base = portfolio_value_now(d.opponent_id)
    WHERE id = d.id;
    RETURN 'accepted';
  END IF;
  UPDATE duels SET status = 'declined', responded_at = now() WHERE id = d.id;
  RETURN 'declined';
END;
$$;

-- This week's duels (live scores) and last week's results, from my side.
CREATE OR REPLACE FUNCTION public.get_my_duels()
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_me UUID := auth.uid(); v_week DATE := duel_week(); v_result JSONB;
BEGIN
  IF v_me IS NULL THEN RAISE EXCEPTION 'Sign in to see your head-to-heads.'; END IF;
  PERFORM settle_duels(v_me);
  SELECT jsonb_build_object(
    'week_start', v_week,
    'duels', COALESCE(jsonb_agg(x.duel ORDER BY x.week_start DESC, x.created_at DESC), '[]'::jsonb),
    'record', duel_record(v_me)
  ) INTO v_result
  FROM (
    SELECT d.week_start, d.created_at, jsonb_build_object(
      'id', d.id,
      'week_start', d.week_start,
      'status', d.status,
      'incoming', d.opponent_id = v_me,
      'friend_id', f.id,
      'friend', public_username(f.username),
      'my_pct', CASE WHEN d.status = 'accepted' THEN duel_pct(portfolio_value_now(v_me), my_base)
        WHEN d.status = 'settled' THEN duel_pct(my_end, my_base) END,
      'their_pct', CASE WHEN d.status = 'accepted' THEN duel_pct(portfolio_value_now(f.id), their_base)
        WHEN d.status = 'settled' THEN duel_pct(their_end, their_base) END,
      'result', CASE WHEN d.status <> 'settled' THEN NULL
        WHEN d.winner_id IS NULL THEN 'tie' WHEN d.winner_id = v_me THEN 'won' ELSE 'lost' END
    ) AS duel
    FROM duels d
    CROSS JOIN LATERAL (SELECT
      CASE WHEN d.challenger_id = v_me THEN d.opponent_id ELSE d.challenger_id END AS friend_id,
      CASE WHEN d.challenger_id = v_me THEN d.challenger_base ELSE d.opponent_base END AS my_base,
      CASE WHEN d.challenger_id = v_me THEN d.opponent_base ELSE d.challenger_base END AS their_base,
      CASE WHEN d.challenger_id = v_me THEN d.challenger_end ELSE d.opponent_end END AS my_end,
      CASE WHEN d.challenger_id = v_me THEN d.opponent_end ELSE d.challenger_end END AS their_end
    ) s
    JOIN users f ON f.id = s.friend_id
    WHERE v_me IN (d.challenger_id, d.opponent_id)
      AND (
        (d.week_start = v_week AND d.status IN ('pending', 'accepted'))
        OR (d.week_start >= v_week - 7 AND d.status = 'settled')
      )
      AND NOT EXISTS (SELECT 1 FROM player_blocks b
        WHERE (b.blocker_id = v_me AND b.blocked_id = f.id) OR (b.blocker_id = f.id AND b.blocked_id = v_me))
  ) x;
  RETURN v_result;
END;
$$;

-- Wins, losses and ties over every settled duel (shown on profiles).
CREATE OR REPLACE FUNCTION public.duel_record(p_user UUID)
RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'wins', count(*) FILTER (WHERE winner_id = p_user),
    'losses', count(*) FILTER (WHERE winner_id IS NOT NULL AND winner_id <> p_user),
    'ties', count(*) FILTER (WHERE winner_id IS NULL)
  )
  FROM duels WHERE status = 'settled' AND p_user IN (challenger_id, opponent_id)
$$;

CREATE OR REPLACE FUNCTION public.get_duel_record(p_user UUID)
RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT duel_record(p_user)
$$;

REVOKE ALL ON FUNCTION public.duel_week(TIMESTAMPTZ), public.duel_week_end(DATE),
  public.duel_end_value(UUID, DATE, TIMESTAMPTZ, NUMERIC), public.duel_pct(NUMERIC, NUMERIC),
  public.settle_duels(UUID), public.duel_record(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.challenge_friend(UUID), public.respond_duel(UUID, BOOLEAN),
  public.get_my_duels(), public.get_duel_record(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.challenge_friend(UUID), public.respond_duel(UUID, BOOLEAN),
  public.get_my_duels(), public.get_duel_record(UUID) TO authenticated;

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
        -- Head-to-head challenges waiting on this player's answer.
        'duel_invites', (
          SELECT COALESCE(jsonb_agg(jsonb_build_object('id', d.id,
            'challenger', public_username(cu.username)) ORDER BY d.created_at), '[]'::jsonb)
          FROM duels d JOIN users cu ON cu.id = d.challenger_id
          WHERE d.opponent_id = t.id AND d.status = 'pending'
            AND d.created_at > p_now - INTERVAL '2 days'
            AND duel_week_end(d.week_start) > p_now
        ),
        -- Sports back from the off-season that this player asked to hear about.
        'season_opens', (
          SELECT COALESCE(jsonb_agg(jsonb_build_object('sport', ss.sport, 'reopened_at', ss.reopened_at)
            ORDER BY ss.reopened_at), '[]'::jsonb)
          FROM season_reminders sr
          JOIN sport_settings ss ON ss.sport = sr.sport
          WHERE sr.user_id = t.id AND ss.is_active
            AND ss.reopened_at > p_now - INTERVAL '3 days'
            AND sr.created_at < ss.reopened_at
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

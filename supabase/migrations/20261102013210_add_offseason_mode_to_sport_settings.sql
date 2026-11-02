-- Off-season mode. A sport switched off between seasons keeps a return date
-- and label ("Opening Day") that the app shows in its place, players can ask
-- to be told when it's back, and switching it on stamps reopened_at, which
-- drives a 'season_open' push to those players and a week-long Home card.
ALTER TABLE public.sport_settings
  ADD COLUMN returns_on DATE,
  ADD COLUMN returns_label TEXT CHECK (char_length(returns_label) BETWEEN 1 AND 40),
  ADD COLUMN reopened_at TIMESTAMPTZ;

-- 2027 Opening Day (Thursday, March 25), per MLB's July 2026 schedule.
UPDATE public.sport_settings SET returns_on = '2027-03-25', returns_label = 'Opening Day'
WHERE sport = 'MLB';

CREATE OR REPLACE FUNCTION public.stamp_sport_reopened()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.is_active AND NOT OLD.is_active THEN
    NEW.reopened_at := now();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER sport_settings_reopened BEFORE UPDATE OF is_active ON public.sport_settings
FOR EACH ROW EXECUTE FUNCTION public.stamp_sport_reopened();

CREATE TABLE public.season_reminders (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  sport sport NOT NULL REFERENCES public.sport_settings(sport) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, sport)
);
CREATE INDEX idx_season_reminders_sport ON public.season_reminders(sport);
ALTER TABLE public.season_reminders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see their own season reminders" ON public.season_reminders
  FOR SELECT TO authenticated USING (user_id = auth.uid());

-- Sports that are off (with their return), plus any back in the last week.
CREATE OR REPLACE FUNCTION public.get_offseason_sports()
RETURNS TABLE (
  sport sport,
  is_active BOOLEAN,
  returns_on DATE,
  returns_label TEXT,
  reopened_at TIMESTAMPTZ,
  reminded BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ss.sport, ss.is_active, ss.returns_on, ss.returns_label, ss.reopened_at,
    EXISTS (SELECT 1 FROM season_reminders sr WHERE sr.user_id = auth.uid() AND sr.sport = ss.sport)
  FROM sport_settings ss
  WHERE NOT ss.is_active OR ss.reopened_at > now() - INTERVAL '7 days'
  ORDER BY ss.is_active DESC, ss.returns_on NULLS LAST, ss.sport
$$;

CREATE OR REPLACE FUNCTION public.set_season_reminder(p_sport sport, p_on BOOLEAN)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to get a reminder.'; END IF;
  IF p_on THEN
    IF NOT EXISTS (SELECT 1 FROM sport_settings WHERE sport = p_sport AND NOT is_active) THEN
      RAISE EXCEPTION 'That sport is already open.';
    END IF;
    INSERT INTO season_reminders(user_id, sport) VALUES (auth.uid(), p_sport)
    ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM season_reminders WHERE user_id = auth.uid() AND sport = p_sport;
  END IF;
  RETURN p_on;
END;
$$;

REVOKE ALL ON FUNCTION public.get_offseason_sports() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_season_reminder(sport, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_offseason_sports() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_season_reminder(sport, BOOLEAN) TO authenticated;

ALTER TABLE public.push_log DROP CONSTRAINT push_log_kind_check;
ALTER TABLE public.push_log ADD CONSTRAINT push_log_kind_check CHECK (kind IN
  ('game_result', 'gift', 'streak', 'leaderboard', 'paused', 'payout', 'price_alert', 'recap', 'season_open', 'duel'));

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

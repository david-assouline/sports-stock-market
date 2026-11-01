-- The app shows "Locks in 42m" on teams before a game, so get_market returns
-- when each team's trading locks next. Same body as
-- 20261027161822_update_get_market_stale_prev_price.sql plus locks_at; the
-- return type changes, so drop and recreate.
DROP FUNCTION public.get_market();

CREATE FUNCTION public.get_market()
 RETURNS TABLE(id uuid, full_name text, team_name text, abbreviation text, sport sport, color text, secondary_color text, price numeric, prev_price numeric, probability numeric, is_locked boolean, lock_reason text, sparkline numeric[], locks_at timestamptz)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT
    t.id,
    t.full_name,
    t.team_name,
    t.team_abbreviation,
    t.sport,
    t.color,
    t.secondary_color,
    tp.current_price,
    prev.price,
    tp.championship_win_probability,
    t.is_locked,
    t.lock_reason,
    COALESCE((
      SELECT array_agg(day_price ORDER BY day)
      FROM (
        SELECT date_trunc('day', h.timestamp) AS day,
               (array_agg(h.price ORDER BY h.timestamp DESC))[1] AS day_price
        FROM team_price_history h
        WHERE h.team_id = t.id AND h.timestamp > NOW() - INTERVAL '7 days'
        GROUP BY 1
      ) d
    ), '{}'),
    next_lock.at
  FROM teams t
  JOIN team_prices tp ON tp.team_id = t.id
  JOIN sport_settings ss ON ss.sport = t.sport AND ss.is_active
  LEFT JOIN LATERAL (
    SELECT h.price
    FROM team_price_history h
    WHERE h.team_id = t.id
      AND h.timestamp <= NOW() - INTERVAL '1 day'
      -- Same row as before when it is recent; none when it is stale.
      AND h.timestamp >= NOW() - INTERVAL '3 days'
    ORDER BY h.timestamp DESC
    LIMIT 1
  ) prev ON true
  -- When trading locks before the team's next game: kickoff minus 2 hours, the
  -- LOCK_BEFORE_MS in src/lib/services/team-lock.ts (keep the two in step).
  -- Only locks still ahead and within a day; games match on full_name, as the
  -- Odds API name maps are empty.
  LEFT JOIN LATERAL (
    SELECT min(g.commence_time) - INTERVAL '2 hours' AS at
    FROM games g
    WHERE NOT g.completed
      AND (g.home_team = t.full_name OR g.away_team = t.full_name)
      AND g.commence_time - INTERVAL '2 hours' > NOW()
      AND g.commence_time < NOW() + INTERVAL '26 hours'
  ) next_lock ON true
  ORDER BY tp.current_price DESC
$function$;

GRANT EXECUTE ON FUNCTION public.get_market() TO anon, authenticated;

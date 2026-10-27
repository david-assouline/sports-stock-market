-- Re-issue of 20261027161122, which was recorded as applied on the hosted
-- database while its file was still empty (a concurrent db push), so none of
-- it ran. Written to be safe whether or not that earlier file ever ran.
-- get_market's prev_price is the latest history row at least a day old. When
-- a sport stops pricing (baseball froze 2026-10-20..27) or a team has not
-- moved for weeks, that row can be weeks old and Trending shows a stale move
-- as today's. Return NULL prev_price when that row is older than 3 days, so
-- the app shows no move instead of a misleading one. Only the lateral join
-- changes; the return type is the same, so no DROP is needed.

CREATE OR REPLACE FUNCTION public.get_market()
RETURNS TABLE (
  id UUID,
  full_name TEXT,
  team_name TEXT,
  abbreviation TEXT,
  sport sport,
  color TEXT,
  secondary_color TEXT,
  price NUMERIC,
  prev_price NUMERIC,
  probability NUMERIC,
  is_locked BOOLEAN,
  lock_reason TEXT,
  sparkline NUMERIC[]
)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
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
    ), '{}')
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
  ORDER BY tp.current_price DESC
$$;

GRANT EXECUTE ON FUNCTION public.get_market() TO anon, authenticated;

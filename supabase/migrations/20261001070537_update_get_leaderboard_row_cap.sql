-- get_leaderboard cut off by rank, so ties let far more than p_limit rows
-- through (after the fresh start everyone tied at 0% and a top 50 returned
-- 169 rows). Cap by position instead; ties still share a displayed rank.

CREATE OR REPLACE FUNCTION public.get_leaderboard(
  p_limit INTEGER DEFAULT 50,
  p_period TEXT DEFAULT 'all',
  p_scope TEXT DEFAULT 'everyone'
)
RETURNS TABLE (
  rank BIGINT,
  user_id UUID,
  username TEXT,
  total_value NUMERIC,
  gain_pct NUMERIC,
  is_me BOOLEAN,
  is_following BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH params AS (
    SELECT
      auth.uid() AS me,
      CASE WHEN p_period IN ('day', 'week', 'month') THEN p_period ELSE 'all' END AS period
  ),
  bounds AS (
    SELECT
      me,
      period,
      CASE WHEN period = 'all' THEN NULL
        ELSE date_trunc(period, NOW() AT TIME ZONE 'America/New_York') AT TIME ZONE 'America/New_York'
      END AS start_at
    FROM params
  ),
  pool AS (
    SELECT u.id, u.username AS uname, u.deposits, u.balance
    FROM users u, bounds b
    WHERE p_scope IS DISTINCT FROM 'following'
      OR u.id = b.me
      OR EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = b.me AND f.followee_id = u.id)
  ),
  vals AS (
    SELECT
      p.id,
      p.uname,
      p.deposits,
      p.balance + COALESCE((
        SELECT SUM(h.quantity * tp.current_price)
        FROM holdings h JOIN team_prices tp ON tp.team_id = h.team_id
        WHERE h.user_id = p.id
      ), 0) AS tv
    FROM pool p
  ),
  based AS (
    SELECT
      v.*,
      CASE WHEN b.period = 'all' THEN v.deposits ELSE COALESCE(
        (SELECT ph.total_value FROM portfolio_history ph
          WHERE ph.user_id = v.id AND ph.snapshot_at >= b.start_at
          ORDER BY ph.snapshot_at ASC LIMIT 1),
        (SELECT ph.total_value FROM portfolio_history ph
          WHERE ph.user_id = v.id AND ph.snapshot_at < b.start_at
          ORDER BY ph.snapshot_at DESC LIMIT 1),
        v.deposits
      ) END AS base,
      b.period,
      b.me
    FROM vals v, bounds b
  ),
  scored AS (
    SELECT
      id, uname, period, me,
      round(tv, 2) AS tv,
      CASE WHEN base > 0 THEN round((tv - base) / base * 100, 2) ELSE 0 END AS g
    FROM based
  ),
  ranked AS (
    SELECT
      RANK() OVER (ORDER BY CASE WHEN period = 'all' THEN tv ELSE g END DESC) AS rk,
      ROW_NUMBER() OVER (
        ORDER BY CASE WHEN period = 'all' THEN tv ELSE g END DESC, public_username(uname)
      ) AS rn,
      s.*
    FROM scored s
  )
  SELECT
    r.rk,
    r.id,
    public_username(r.uname),
    r.tv,
    r.g,
    r.id = r.me,
    EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = r.me AND f.followee_id = r.id)
  FROM ranked r
  WHERE r.rn <= LEAST(GREATEST(p_limit, 1), 200) OR r.id = r.me
  ORDER BY r.rk, public_username(r.uname)
$$;

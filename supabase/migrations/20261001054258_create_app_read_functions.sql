-- Read functions for the mobile app: one round trip per screen instead of one
-- query per team. Also closes a privacy leak: "Authenticated users can view all
-- profiles" let any signed-in user read every user's row, including email
-- addresses. Leaderboards now go through get_leaderboard(), which returns only
-- usernames and values.

-- ============================================================================
-- MARKET: every tradable team with price, 24h-ago price and a 7-day sparkline
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_market()
RETURNS TABLE (
  id UUID,
  full_name TEXT,
  team_name TEXT,
  abbreviation TEXT,
  sport sport,
  color TEXT,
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
    WHERE h.team_id = t.id AND h.timestamp <= NOW() - INTERVAL '1 day'
    ORDER BY h.timestamp DESC
    LIMIT 1
  ) prev ON true
  ORDER BY tp.current_price DESC
$$;

-- ============================================================================
-- TEAM HISTORY: chart points, hourly up to 7 days, daily beyond
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_team_history(p_team_id UUID, p_days INTEGER DEFAULT 7)
RETURNS TABLE (ts TIMESTAMPTZ, price NUMERIC)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT bucket, (array_agg(h.price ORDER BY h.timestamp DESC))[1]
  FROM (
    SELECT h.*, date_trunc(CASE WHEN p_days <= 7 THEN 'hour' ELSE 'day' END, h.timestamp) AS bucket
    FROM team_price_history h
    WHERE h.team_id = p_team_id
      AND h.timestamp > NOW() - make_interval(days => LEAST(GREATEST(p_days, 1), 365))
  ) h
  GROUP BY bucket
  ORDER BY bucket
$$;

-- ============================================================================
-- LEADERBOARD: live value = balance + holdings at current prices
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_leaderboard(p_limit INTEGER DEFAULT 50)
RETURNS TABLE (
  rank BIGINT,
  user_id UUID,
  username TEXT,
  total_value NUMERIC,
  gain_pct NUMERIC,
  is_me BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH values AS (
    SELECT
      u.id,
      u.username,
      u.deposits,
      u.balance + COALESCE(SUM(h.quantity * tp.current_price), 0) AS total_value
    FROM users u
    LEFT JOIN holdings h ON h.user_id = u.id
    LEFT JOIN team_prices tp ON tp.team_id = h.team_id
    GROUP BY u.id
  ),
  ranked AS (
    SELECT
      RANK() OVER (ORDER BY total_value DESC) AS rank,
      id,
      username,
      round(total_value, 2) AS total_value,
      CASE WHEN deposits > 0 THEN round((total_value - deposits) / deposits * 100, 2) ELSE 0 END AS gain_pct
    FROM values
  )
  SELECT rank, id, username, total_value, gain_pct, id = auth.uid()
  FROM ranked
  WHERE rank <= LEAST(GREATEST(p_limit, 1), 200) OR id = auth.uid()
  ORDER BY rank, username
$$;

REVOKE ALL ON FUNCTION public.get_leaderboard(INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_leaderboard(INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_market() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_team_history(UUID, INTEGER) TO anon, authenticated;

-- ============================================================================
-- PRIVACY: users can read only their own profile row again
-- ============================================================================

DROP POLICY IF EXISTS "Authenticated users can view all profiles" ON public.users;

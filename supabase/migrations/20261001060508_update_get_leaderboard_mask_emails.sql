-- Five players chose an email address as their username, which put it on the
-- public leaderboard. get_leaderboard() now shows only the part before the @.
-- (The usernames themselves are untouched; the profile edit UI should reject
-- @ going forward.)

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
      CASE WHEN u.username LIKE '%@%' THEN split_part(u.username, '@', 1) ELSE u.username END AS username,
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

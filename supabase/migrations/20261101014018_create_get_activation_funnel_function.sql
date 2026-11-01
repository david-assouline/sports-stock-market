-- Weekly activation cohorts for /admin: accounts created per Toronto week
-- (Monday start), how many onboarded and traded, and day-1 / day-7 return
-- among accounts old enough to have had the chance. Same exclusions and
-- definitions as scripts/activation-funnel.sql and get_daily_app_digest (no
-- test or house accounts; game_visits is the app-open signal). Service role
-- only.
CREATE OR REPLACE FUNCTION public.get_activation_funnel(p_weeks integer DEFAULT 8)
RETURNS TABLE (
  week_start date,
  accounts bigint,
  onboarded bigint,
  traded_24h bigint,
  traded_ever bigint,
  d1_eligible bigint,
  d1_returned bigint,
  d7_eligible bigint,
  d7_returned bigint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  WITH bounds AS (
    SELECT date_trunc('week', now() AT TIME ZONE 'America/Toronto') AS this_week,
      greatest(least(p_weeks, 52), 1) AS weeks
  ),
  players AS (
    SELECT u.id, u.created_at, u.onboarded_at
    FROM public.users u
    JOIN auth.users a ON a.id = u.id
    WHERE coalesce(a.raw_app_meta_data->>'test_account', '') <> 'native_e2e'
      AND lower(coalesce(a.email, '')) NOT LIKE 'sporty-e2e%'
      AND NOT EXISTS (SELECT 1 FROM public.house_accounts h WHERE h.user_id = u.id)
      AND u.created_at >= (
        SELECT (this_week - make_interval(weeks => weeks - 1))
          AT TIME ZONE 'America/Toronto'
        FROM bounds
      )
  ),
  first_trade AS (
    SELECT t.user_id, min(t.created_at) AS at
    FROM public.transactions t
    JOIN players p ON p.id = t.user_id
    WHERE t.type IN ('BUY', 'SELL') AND t.status = 'COMPLETED'
    GROUP BY t.user_id
  ),
  first_visit AS (
    SELECT g.user_id, min(g.day) AS day
    FROM public.game_visits g
    JOIN players p ON p.id = g.user_id
    GROUP BY g.user_id
  ),
  returned AS (
    SELECT f.user_id,
      bool_or(g.day = f.day + 1) AS d1,
      bool_or(g.day = f.day + 7) AS d7
    FROM first_visit f
    JOIN public.game_visits g ON g.user_id = f.user_id
    GROUP BY f.user_id
  ),
  cohorts AS (
    SELECT
      date_trunc('week', p.created_at AT TIME ZONE 'America/Toronto')::date AS week,
      count(*) AS accounts,
      count(p.onboarded_at) AS onboarded,
      count(*) FILTER (WHERE ft.at < p.created_at + interval '1 day') AS traded_24h,
      count(ft.user_id) AS traded_ever,
      count(*) FILTER (WHERE p.created_at < now() - interval '2 days') AS d1_eligible,
      count(*) FILTER (WHERE r.d1 AND p.created_at < now() - interval '2 days') AS d1_returned,
      count(*) FILTER (WHERE p.created_at < now() - interval '8 days') AS d7_eligible,
      count(*) FILTER (WHERE r.d7 AND p.created_at < now() - interval '8 days') AS d7_returned
    FROM players p
    LEFT JOIN first_trade ft ON ft.user_id = p.id
    LEFT JOIN returned r ON r.user_id = p.id
    GROUP BY 1
  )
  -- Every week in range, so a week with no sign-ups shows as zeros.
  SELECT w.week::date,
    coalesce(c.accounts, 0), coalesce(c.onboarded, 0),
    coalesce(c.traded_24h, 0), coalesce(c.traded_ever, 0),
    coalesce(c.d1_eligible, 0), coalesce(c.d1_returned, 0),
    coalesce(c.d7_eligible, 0), coalesce(c.d7_returned, 0)
  FROM bounds b
  CROSS JOIN generate_series(
    b.this_week - make_interval(weeks => b.weeks - 1), b.this_week, interval '1 week'
  ) AS w(week)
  LEFT JOIN cohorts c ON c.week = w.week::date
  ORDER BY 1 DESC;
$$;

REVOKE ALL ON FUNCTION public.get_activation_funnel(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_activation_funnel(integer) TO service_role;

-- Team page social proof: how many players bought this team today (since
-- midnight New York, the leaderboard's day). Test accounts don't count, the
-- same rule as the market activity feed. Guests see it too.
CREATE OR REPLACE FUNCTION public.get_team_buyers_today(p_team_id UUID)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(DISTINCT tx.user_id)::int
  FROM transactions tx
  JOIN auth.users au ON au.id = tx.user_id
  WHERE tx.team_id = p_team_id
    AND tx.type = 'BUY' AND tx.status = 'COMPLETED'
    AND tx.created_at >= date_trunc('day', now() AT TIME ZONE 'America/New_York') AT TIME ZONE 'America/New_York'
    AND coalesce(au.raw_app_meta_data ->> 'test_account', '') <> 'native_e2e'
$$;

REVOKE ALL ON FUNCTION public.get_team_buyers_today(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_team_buyers_today(UUID) TO anon, authenticated;

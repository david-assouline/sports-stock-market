-- Drop the implicit PUBLIC execute grant on the snapshot lookup functions.
--
-- Postgres grants EXECUTE to PUBLIC on every new function. Both of these are
-- SECURITY INVOKER, so RLS already limits them to exactly what the caller could
-- read from portfolio_history directly (verified: anon receives an empty set).
-- Revoking anyway keeps them consistent with recalculate_user_rankings and
-- means a later switch to SECURITY DEFINER cannot silently expose them.

REVOKE ALL ON FUNCTION public.get_latest_snapshots(uuid[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_snapshots_at_date(uuid[], timestamptz) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_latest_snapshots(uuid[]) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_snapshots_at_date(uuid[], timestamptz) TO authenticated, service_role;

-- Latest-snapshot-per-user lookups for the leaderboard.
--
-- The client-side versions asked for `userIds.length * N` rows, but PostgREST
-- caps any response at 1000 regardless of the requested limit. Because the
-- snapshot cron writes every user's row with the same timestamp, ordering by
-- snapshot_at DESC and taking 1000 returned an arbitrary subset of users; the
-- rest silently fell back to a $0 portfolio on the leaderboard.
--
-- DISTINCT ON gets exactly one row per user in a single statement, using
-- idx_portfolio_history_user_id (user_id, snapshot_at DESC), and is unaffected
-- by the row cap because the result is already one row per user.
--
-- SECURITY INVOKER (the default): RLS still applies. Migration 016 already lets
-- authenticated users read all portfolio history, which is what the leaderboard
-- relies on, so no elevated privileges are needed here.

CREATE OR REPLACE FUNCTION public.get_latest_snapshots(p_user_ids uuid[])
RETURNS SETOF portfolio_history
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT DISTINCT ON (user_id) *
  FROM portfolio_history
  WHERE user_id = ANY(p_user_ids)
  ORDER BY user_id, snapshot_at DESC;
$$;

-- Most recent total_value per user at or before a point in time, used for the
-- weekly/monthly gain calculations.
CREATE OR REPLACE FUNCTION public.get_snapshots_at_date(
  p_user_ids uuid[],
  p_before timestamptz
)
RETURNS TABLE (user_id uuid, total_value numeric)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT DISTINCT ON (ph.user_id) ph.user_id, ph.total_value
  FROM portfolio_history ph
  WHERE ph.user_id = ANY(p_user_ids)
    AND ph.snapshot_at <= p_before
  ORDER BY ph.user_id, ph.snapshot_at DESC;
$$;

GRANT EXECUTE ON FUNCTION public.get_latest_snapshots(uuid[]) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_snapshots_at_date(uuid[], timestamptz) TO authenticated, service_role;

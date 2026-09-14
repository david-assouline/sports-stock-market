-- Ranks every user by the total_value of their most recent portfolio snapshot.
--
-- Replaces a client-side loop that issued two round trips per user (one to read
-- the latest snapshot, one to write the rank). At 1100+ users that exceeded the
-- cron's 60s budget, so most users were never ranked at all. This does the whole
-- job in a single statement using idx_portfolio_history_user_id (user_id,
-- snapshot_at DESC).
--
-- RANK() rather than a row counter: users tied on total_value (e.g. everyone who
-- has never traded sits at exactly their starting balance) previously received
-- arbitrary distinct ranks that reshuffled on every run. Ties now share a rank.
--
-- Returns the number of users ranked.

CREATE OR REPLACE FUNCTION public.recalculate_user_rankings()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  updated_count integer;
BEGIN
  WITH latest AS (
    SELECT DISTINCT ON (user_id) user_id, total_value
    FROM portfolio_history
    ORDER BY user_id, snapshot_at DESC
  ),
  ranked AS (
    SELECT user_id, RANK() OVER (ORDER BY total_value DESC) AS position
    FROM latest
  )
  UPDATE users u
  SET rank = ranked.position
  FROM ranked
  WHERE u.id = ranked.user_id
    AND u.rank IS DISTINCT FROM ranked.position;

  GET DIAGNOSTICS updated_count = ROW_COUNT;

  RETURN updated_count;
END;
$$;

-- Cron jobs call this with the service role key; no anon/authenticated access.
REVOKE ALL ON FUNCTION public.recalculate_user_rankings() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.recalculate_user_rankings() FROM anon;
REVOKE ALL ON FUNCTION public.recalculate_user_rankings() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.recalculate_user_rankings() TO service_role;

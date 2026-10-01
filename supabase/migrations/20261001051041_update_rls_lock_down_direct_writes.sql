-- Lock down direct writes to money and positions.
--
-- Before this, RLS let every signed-in user write their own balance, holdings,
-- transactions and portfolio snapshots straight from the client (the anon key
-- and the user's JWT are both public), so anyone could set their own balance or
-- fake a leaderboard snapshot. Trades now go only through execute_buy /
-- execute_sell (20261001050527_create_trade_functions), which run as
-- SECURITY DEFINER and are unaffected by these restrictions. Cron jobs use the
-- service role, which bypasses RLS.

-- ============================================================================
-- USERS: profile fields only
-- ============================================================================

-- Profiles are created by the handle_new_user() trigger (SECURITY DEFINER).
DROP POLICY IF EXISTS "Users can insert own profile" ON public.users;
REVOKE INSERT ON public.users FROM anon, authenticated;

-- Row policy "Users can update own profile" stays; column grants decide what.
-- balance, deposits, rank, referral_*, followers/following, has_completed_first_trade
-- and last_trade_at are server-owned from now on.
REVOKE UPDATE ON public.users FROM anon, authenticated;
GRANT UPDATE (username, email_notifications, theme, last_login_at) ON public.users TO authenticated;

-- ============================================================================
-- HOLDINGS / TRANSACTIONS / PORTFOLIO HISTORY: read-only for users
-- ============================================================================

DROP POLICY IF EXISTS "Users can insert own holdings" ON public.holdings;
DROP POLICY IF EXISTS "Users can update own holdings" ON public.holdings;
DROP POLICY IF EXISTS "Users can delete own holdings" ON public.holdings;
REVOKE INSERT, UPDATE, DELETE ON public.holdings FROM anon, authenticated;

DROP POLICY IF EXISTS "Users can insert own transactions" ON public.transactions;
REVOKE INSERT, UPDATE, DELETE ON public.transactions FROM anon, authenticated;

DROP POLICY IF EXISTS "Users can insert own portfolio history" ON public.portfolio_history;
REVOKE INSERT, UPDATE, DELETE ON public.portfolio_history FROM anon, authenticated;

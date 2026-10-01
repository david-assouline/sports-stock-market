-- Remove the 1,000 generated test/bot accounts (all on the non-routable
-- sportytest.local domain, created 2025-12-31 → 2026-03-28) and everything
-- linked to them. Approved by the owner on 2026-10-01.
--
-- A full export of every deleted row was taken first:
--   backups/bots-2026-10-01/{users,auth_users,holdings,transactions,portfolio_history}.json
--   (1,000 / 1,000 / 1,434 / 12,233 / 106,590 rows; git-ignored)
--
-- Deleting from auth.users cascades to public.users, which cascades to
-- holdings, transactions, portfolio_history and referral_invitations.

-- 1. Real users who follow (or are followed by) bots: drop the bot ids.
WITH bots AS (
  SELECT id::text AS id FROM public.users WHERE email LIKE '%@sportytest.local'
)
UPDATE public.users u
SET
  followers = ARRAY(SELECT f FROM unnest(u.followers) f WHERE f NOT IN (SELECT id FROM bots)),
  following = ARRAY(SELECT f FROM unnest(u.following) f WHERE f NOT IN (SELECT id FROM bots))
WHERE u.email NOT LIKE '%@sportytest.local'
  AND EXISTS (
    SELECT 1 FROM unnest(u.followers || u.following) f WHERE f IN (SELECT id FROM bots)
  );

-- 2. Delete the accounts (cascades through all user-owned tables).
DELETE FROM auth.users WHERE email LIKE '%@sportytest.local';
DELETE FROM public.users WHERE email LIKE '%@sportytest.local';

-- 3. Re-rank the remaining players without the bots.
SELECT public.recalculate_user_rankings();

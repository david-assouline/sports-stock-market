-- Fresh start for the Sporty Coins relaunch (owner-approved 2026-10-01).
-- Every existing player restarts at the new 1,000 SC starting balance:
--   * open positions are retired (no payout),
--   * portfolio snapshots are cleared so the leaderboard restarts,
--   * trade history is kept, with one "Fresh start" entry per player.
-- Backup of every changed/deleted row: backups/fresh-start-2026-10-01/ (git-ignored).
-- (20261001053612_update_users_fresh_start_1000 was applied empty and changed nothing.)

DELETE FROM public.holdings;
DELETE FROM public.portfolio_history;

UPDATE public.users SET balance = 1000, deposits = 1000, rank = NULL;

INSERT INTO public.transactions (user_id, type, amount, balance_after, fee, description, status)
SELECT id, 'DEPOSIT', 1000, 1000, 0, 'Fresh start: balance set to 1,000 SC for the relaunch', 'COMPLETED'
FROM public.users;

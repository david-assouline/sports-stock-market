-- CLEANUP: Remove team price history prior to Feb 1, 2026 2:00 AM ET (7:00 AM UTC)

DELETE FROM team_price_history
WHERE timestamp < '2026-02-01 07:00:00+00';

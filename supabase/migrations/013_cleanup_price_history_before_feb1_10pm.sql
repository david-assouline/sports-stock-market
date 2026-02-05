-- CLEANUP: Remove team price history prior to Feb 1, 2026 10:00 PM ET (Feb 2, 2026 3:00 AM UTC)

DELETE FROM team_price_history
WHERE timestamp < '2026-02-02 03:00:00+00';

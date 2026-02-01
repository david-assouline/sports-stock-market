-- ============================================================================
-- REMOVE EXPECTED_WINS: No longer used since dividends were removed
-- ============================================================================

ALTER TABLE team_prices DROP COLUMN expected_wins;
ALTER TABLE team_price_history DROP COLUMN expected_wins;

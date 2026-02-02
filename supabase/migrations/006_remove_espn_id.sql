-- ============================================================================
-- REMOVE ESPN_ID: No longer needed since we use The Odds API for all data
-- ============================================================================

ALTER TABLE teams DROP COLUMN IF EXISTS espn_id;

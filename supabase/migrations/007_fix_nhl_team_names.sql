-- ============================================================================
-- FIX NHL TEAM NAMES: Match The Odds API exactly
-- ============================================================================

-- Update Montreal Canadiens to have the accent
UPDATE teams
SET full_name = 'Montréal Canadiens'
WHERE full_name = 'Montreal Canadiens' AND sport = 'NHL';

-- Update St. Louis Blues to remove the period
UPDATE teams
SET full_name = 'St Louis Blues'
WHERE full_name = 'St. Louis Blues' AND sport = 'NHL';

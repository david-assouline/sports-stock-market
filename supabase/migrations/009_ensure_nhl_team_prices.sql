-- ============================================================================
-- ENSURE NHL TEAM PRICES: Make sure all NHL teams have pricing data
-- ============================================================================

-- Insert pricing for any NHL teams that don't have it yet
INSERT INTO team_prices (team_id, championship_win_probability, current_price)
SELECT
  id,
  0.03125,  -- ~1/32 default probability
  10.00
FROM teams
WHERE sport = 'NHL'
AND id NOT IN (SELECT team_id FROM team_prices);

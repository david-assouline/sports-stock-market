-- ALLOW ANONYMOUS READ ACCESS TO PUBLIC TABLES
-- Fix: Landing page needs to read teams and prices without authentication

-- Drop existing policies that restrict to authenticated users only
DROP POLICY IF EXISTS "Anyone can view teams" ON teams;
DROP POLICY IF EXISTS "Anyone can view games" ON games;
DROP POLICY IF EXISTS "Anyone can view team prices" ON team_prices;
DROP POLICY IF EXISTS "Anyone can view team price history" ON team_price_history;

-- Recreate policies to allow both anonymous and authenticated users
CREATE POLICY "Anyone can view teams" ON teams
  FOR SELECT USING (true);

CREATE POLICY "Anyone can view games" ON games
  FOR SELECT USING (true);

CREATE POLICY "Anyone can view team prices" ON team_prices
  FOR SELECT USING (true);

CREATE POLICY "Anyone can view team price history" ON team_price_history
  FOR SELECT USING (true);

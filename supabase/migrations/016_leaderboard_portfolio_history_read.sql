-- Allow authenticated users to read all portfolio_history rows for the leaderboard.
-- The existing policy only allows users to read their own rows (auth.uid() = user_id),
-- which caused all other players to show $0 on the leaderboard.

CREATE POLICY "Authenticated users can view all portfolio history" ON portfolio_history
  FOR SELECT TO authenticated USING (true);

-- Allow authenticated users to view other users' holdings and transactions.
-- Required for the portfolio profile page to display another user's positions and trade history.
-- Existing policies only allow users to read their own rows.

CREATE POLICY "Authenticated users can view all holdings" ON holdings
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can view all transactions" ON transactions
  FOR SELECT TO authenticated USING (true);

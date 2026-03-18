-- Allow authenticated users to view other users' public profile info (username, rank)
-- Required for the leaderboard to display all users, not just the current user.
-- The existing "Users can view own profile" policy only allows uid = id.

CREATE POLICY "Authenticated users can view all profiles" ON users
  FOR SELECT TO authenticated USING (true);

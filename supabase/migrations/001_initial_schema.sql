-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE sport AS ENUM ('NFL', 'NBA', 'NHL');
CREATE TYPE game_status AS ENUM ('SCHEDULED', 'IN_PROGRESS', 'FINAL', 'CANCELLED');
CREATE TYPE transaction_type AS ENUM ('BUY', 'SELL', 'DEPOSIT', 'WITHDRAWAL', 'BONUS');
CREATE TYPE transaction_status AS ENUM ('PENDING', 'COMPLETED', 'FAILED', 'CANCELLED');
CREATE TYPE referral_status AS ENUM ('PENDING', 'COMPLETED', 'EXPIRED');
CREATE TYPE theme AS ENUM ('light', 'dark', 'system');

-- ============================================================================
-- USERS TABLE
-- ============================================================================

CREATE TABLE users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  username TEXT CHECK (char_length(username) >= 3 AND char_length(username) <= 30),
  balance DECIMAL(12, 2) NOT NULL DEFAULT 10000 CHECK (balance >= 0),
  deposits DECIMAL(12, 2) NOT NULL DEFAULT 10000 CHECK (deposits >= 0),
  email_notifications BOOLEAN NOT NULL DEFAULT true,
  theme theme NOT NULL DEFAULT 'system',
  last_login_at TIMESTAMPTZ,
  last_trade_at TIMESTAMPTZ,
  rank INTEGER,
  followers TEXT[] NOT NULL DEFAULT '{}',
  following TEXT[] NOT NULL DEFAULT '{}',
  referred_by UUID REFERENCES users(id),
  referral_count INTEGER NOT NULL DEFAULT 0 CHECK (referral_count >= 0),
  referral_earnings DECIMAL(12, 2) NOT NULL DEFAULT 0 CHECK (referral_earnings >= 0),
  has_completed_first_trade BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_rank ON users(rank);
CREATE INDEX idx_users_referred_by ON users(referred_by);

-- ============================================================================
-- TEAMS TABLE
-- ============================================================================

CREATE TABLE teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL UNIQUE,
  city TEXT NOT NULL,
  team_name TEXT NOT NULL,
  team_abbreviation TEXT NOT NULL,
  espn_id INTEGER NOT NULL,
  sport sport NOT NULL,
  color TEXT NOT NULL,
  is_locked BOOLEAN NOT NULL DEFAULT false,
  lock_reason TEXT,
  next_game_id UUID,
  locked_until TIMESTAMPTZ
);

CREATE UNIQUE INDEX idx_teams_full_name_sport ON teams(full_name, sport);
CREATE INDEX idx_teams_sport ON teams(sport);
CREATE INDEX idx_teams_is_locked ON teams(is_locked);
CREATE INDEX idx_teams_espn_id ON teams(espn_id);

-- ============================================================================
-- GAMES TABLE
-- ============================================================================

CREATE TABLE games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sport sport NOT NULL,
  game_date TIMESTAMPTZ NOT NULL,
  season_year INTEGER,
  season_type INTEGER,
  week INTEGER,
  home_team_id UUID NOT NULL REFERENCES teams(id),
  home_team_name TEXT NOT NULL,
  home_score INTEGER,
  away_team_id UUID NOT NULL REFERENCES teams(id),
  away_team_name TEXT NOT NULL,
  away_score INTEGER,
  winner_team_id UUID REFERENCES teams(id),
  status game_status NOT NULL DEFAULT 'SCHEDULED',
  external_game_id TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_games_sport ON games(sport);
CREATE INDEX idx_games_game_date ON games(game_date DESC);
CREATE INDEX idx_games_home_team_id ON games(home_team_id, game_date DESC);
CREATE INDEX idx_games_away_team_id ON games(away_team_id, game_date DESC);
CREATE INDEX idx_games_winner_team_id ON games(winner_team_id, status);
CREATE INDEX idx_games_status ON games(status);
CREATE INDEX idx_games_season ON games(season_year, season_type, week);

-- Add foreign key for teams.next_game_id after games table exists
ALTER TABLE teams ADD CONSTRAINT fk_teams_next_game FOREIGN KEY (next_game_id) REFERENCES games(id);

-- ============================================================================
-- HOLDINGS TABLE
-- ============================================================================

CREATE TABLE holdings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES teams(id),
  sport sport NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity >= 1),
  average_cost DECIMAL(12, 2) NOT NULL CHECK (average_cost >= 0),
  total_cost DECIMAL(12, 2) NOT NULL CHECK (total_cost >= 0),
  first_purchased_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, team_id)
);

CREATE INDEX idx_holdings_user_id ON holdings(user_id);
CREATE INDEX idx_holdings_team_id ON holdings(team_id);
CREATE INDEX idx_holdings_sport ON holdings(sport);

-- ============================================================================
-- TRANSACTIONS TABLE
-- ============================================================================

CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type transaction_type NOT NULL,
  team_id UUID REFERENCES teams(id),
  quantity INTEGER CHECK (quantity >= 1),
  price_per_share DECIMAL(12, 2) CHECK (price_per_share >= 0),
  amount DECIMAL(12, 2) NOT NULL,
  balance_after DECIMAL(12, 2) NOT NULL CHECK (balance_after >= 0),
  fee DECIMAL(12, 2) NOT NULL DEFAULT 0 CHECK (fee >= 0),
  description TEXT,
  status transaction_status NOT NULL DEFAULT 'COMPLETED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_transactions_user_id ON transactions(user_id, created_at DESC);
CREATE INDEX idx_transactions_type ON transactions(type, created_at DESC);
CREATE INDEX idx_transactions_status ON transactions(status);
CREATE INDEX idx_transactions_team_id ON transactions(team_id, created_at DESC);

-- ============================================================================
-- TEAM PRICES TABLE
-- ============================================================================

CREATE TABLE team_prices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL UNIQUE REFERENCES teams(id),
  championship_win_probability DECIMAL(10, 6) NOT NULL,
  current_price DECIMAL(12, 2) NOT NULL,
  expected_wins DECIMAL(6, 2) NOT NULL,
  last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_team_prices_team_id ON team_prices(team_id);

-- ============================================================================
-- TEAM PRICE HISTORY TABLE (Time-series)
-- ============================================================================

CREATE TABLE team_price_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES teams(id),
  championship_win_probability DECIMAL(10, 6) NOT NULL,
  price DECIMAL(12, 2) NOT NULL,
  expected_wins DECIMAL(6, 2) NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_team_price_history_team_id ON team_price_history(team_id, timestamp DESC);
CREATE INDEX idx_team_price_history_timestamp ON team_price_history(timestamp DESC);

-- ============================================================================
-- PORTFOLIO HISTORY TABLE
-- ============================================================================

CREATE TABLE portfolio_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  total_value DECIMAL(12, 2) NOT NULL CHECK (total_value >= 0),
  cash_balance DECIMAL(12, 2) NOT NULL CHECK (cash_balance >= 0),
  holdings_value DECIMAL(12, 2) NOT NULL CHECK (holdings_value >= 0),
  unrealized_gain_loss DECIMAL(12, 2) NOT NULL,
  unrealized_gain_loss_percent DECIMAL(8, 4) NOT NULL,
  breakdown JSONB NOT NULL DEFAULT '[]',
  snapshot_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_portfolio_history_user_id ON portfolio_history(user_id, snapshot_at DESC);
CREATE INDEX idx_portfolio_history_snapshot_at ON portfolio_history(snapshot_at DESC);

-- ============================================================================
-- REFERRAL INVITATIONS TABLE
-- ============================================================================

CREATE TABLE referral_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invited_email TEXT NOT NULL UNIQUE,
  status referral_status NOT NULL DEFAULT 'PENDING',
  referred_user_id UUID REFERENCES users(id),
  bonus_amount DECIMAL(12, 2) NOT NULL DEFAULT 500,
  invited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_referral_invitations_referrer_id ON referral_invitations(referrer_id, status);
CREATE INDEX idx_referral_invitations_invited_email ON referral_invitations(invited_email);
CREATE INDEX idx_referral_invitations_status ON referral_invitations(status);

-- ============================================================================
-- UPDATED_AT TRIGGER FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply updated_at triggers
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_games_updated_at BEFORE UPDATE ON games
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_holdings_updated_at BEFORE UPDATE ON holdings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_referral_invitations_updated_at BEFORE UPDATE ON referral_invitations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE games ENABLE ROW LEVEL SECURITY;
ALTER TABLE holdings ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_price_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE portfolio_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE referral_invitations ENABLE ROW LEVEL SECURITY;

-- Users: Can read own profile, update own profile
CREATE POLICY "Users can view own profile" ON users
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON users
  FOR UPDATE USING (auth.uid() = id);

-- Allow inserting own user record (for initial signup)
CREATE POLICY "Users can insert own profile" ON users
  FOR INSERT WITH CHECK (auth.uid() = id);

-- Teams: Everyone can read teams
CREATE POLICY "Anyone can view teams" ON teams
  FOR SELECT TO authenticated USING (true);

-- Games: Everyone can read games
CREATE POLICY "Anyone can view games" ON games
  FOR SELECT TO authenticated USING (true);

-- Holdings: Users can only see/modify their own holdings
CREATE POLICY "Users can view own holdings" ON holdings
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own holdings" ON holdings
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own holdings" ON holdings
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own holdings" ON holdings
  FOR DELETE USING (auth.uid() = user_id);

-- Transactions: Users can only see/insert their own transactions
CREATE POLICY "Users can view own transactions" ON transactions
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own transactions" ON transactions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Team Prices: Everyone can read
CREATE POLICY "Anyone can view team prices" ON team_prices
  FOR SELECT TO authenticated USING (true);

-- Team Price History: Everyone can read
CREATE POLICY "Anyone can view team price history" ON team_price_history
  FOR SELECT TO authenticated USING (true);

-- Portfolio History: Users can only see their own
CREATE POLICY "Users can view own portfolio history" ON portfolio_history
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own portfolio history" ON portfolio_history
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Referral Invitations: Users can see/manage their own invitations
CREATE POLICY "Users can view own referral invitations" ON referral_invitations
  FOR SELECT USING (auth.uid() = referrer_id OR auth.uid() = referred_user_id);

CREATE POLICY "Users can insert own referral invitations" ON referral_invitations
  FOR INSERT WITH CHECK (auth.uid() = referrer_id);

CREATE POLICY "Users can update own referral invitations" ON referral_invitations
  FOR UPDATE USING (auth.uid() = referrer_id);

-- ============================================================================
-- SERVICE ROLE POLICIES (for cron jobs and admin operations)
-- ============================================================================

-- These policies allow the service role to perform all operations
-- Service role bypasses RLS by default, but we add explicit policies for clarity

-- Allow service role to read all users for leaderboard calculations
CREATE POLICY "Service role can view all users" ON users
  FOR SELECT TO service_role USING (true);

CREATE POLICY "Service role can update all users" ON users
  FOR UPDATE TO service_role USING (true);

-- Allow service role to manage teams and games (for ESPN sync)
CREATE POLICY "Service role can manage teams" ON teams
  FOR ALL TO service_role USING (true);

CREATE POLICY "Service role can manage games" ON games
  FOR ALL TO service_role USING (true);

-- Allow service role to manage prices (for price updates)
CREATE POLICY "Service role can manage team prices" ON team_prices
  FOR ALL TO service_role USING (true);

CREATE POLICY "Service role can manage team price history" ON team_price_history
  FOR ALL TO service_role USING (true);

-- Allow service role to manage portfolio history (for snapshots)
CREATE POLICY "Service role can manage portfolio history" ON portfolio_history
  FOR ALL TO service_role USING (true);

-- Allow service role to manage holdings (for trade execution)
CREATE POLICY "Service role can manage holdings" ON holdings
  FOR ALL TO service_role USING (true);

-- Allow service role to manage transactions (for trade execution)
CREATE POLICY "Service role can manage transactions" ON transactions
  FOR ALL TO service_role USING (true);

-- Allow service role to manage referrals
CREATE POLICY "Service role can manage referral invitations" ON referral_invitations
  FOR ALL TO service_role USING (true);

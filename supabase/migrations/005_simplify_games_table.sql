-- ============================================================================
-- SIMPLIFY GAMES TABLE: Match The Odds API response structure
-- ============================================================================

-- Drop the foreign key constraint from teams.next_game_id
ALTER TABLE teams DROP CONSTRAINT IF EXISTS fk_teams_next_game;

-- Drop the next_game_id column (no longer needed with new schema)
ALTER TABLE teams DROP COLUMN IF EXISTS next_game_id;

-- Drop existing games table and its indexes
DROP TABLE IF EXISTS games CASCADE;

-- Drop the old game_status enum (no longer needed)
DROP TYPE IF EXISTS game_status;

-- Create simplified games table matching The Odds API response
CREATE TABLE games (
  id TEXT PRIMARY KEY,                    -- API game ID (e.g., "f88302801f1e0115208763541c130fab")
  sport_title TEXT NOT NULL,              -- "NHL", "NFL"
  commence_time TIMESTAMPTZ NOT NULL,     -- When the game starts/started
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  home_team TEXT NOT NULL,                -- Team name from API
  away_team TEXT NOT NULL,                -- Team name from API
  scores JSONB,                           -- [{"name": "...", "score": "..."}] or null
  last_update TIMESTAMPTZ,                -- API's last_update field
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for common queries
CREATE INDEX idx_games_sport_title ON games(sport_title);
CREATE INDEX idx_games_commence_time ON games(commence_time DESC);
CREATE INDEX idx_games_completed ON games(completed);
CREATE INDEX idx_games_home_team ON games(home_team);
CREATE INDEX idx_games_away_team ON games(away_team);

-- Composite index for team lock queries (upcoming/in-progress games)
CREATE INDEX idx_games_upcoming ON games(completed, commence_time)
  WHERE completed = FALSE;

-- Update trigger for updated_at
CREATE TRIGGER update_games_updated_at
  BEFORE UPDATE ON games
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Row Level Security
ALTER TABLE games ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view games"
  ON games FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can manage games"
  ON games FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

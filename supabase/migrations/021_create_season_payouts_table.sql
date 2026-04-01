-- Season Payouts Table
-- Tracks completed season-end payout jobs to prevent double-processing.
-- The SEASON_PAYOUT transaction type was added in migration 020 (separate
-- migration required because PostgreSQL cannot use a new enum value in the
-- same transaction that added it).

CREATE TYPE season_payout_status AS ENUM ('PENDING', 'COMPLETED', 'FAILED');

CREATE TABLE season_payouts (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- What season this covers
  sport                sport NOT NULL,
  season_year          INTEGER NOT NULL,

  -- The winning team
  champion_team_id     UUID NOT NULL REFERENCES teams(id),

  -- Payout config
  payout_per_share     DECIMAL(12, 2) NOT NULL DEFAULT 100.00,

  -- Summary stats populated at completion
  total_users_affected INTEGER NOT NULL DEFAULT 0,
  total_winner_users   INTEGER NOT NULL DEFAULT 0,
  total_amount_paid    DECIMAL(14, 2) NOT NULL DEFAULT 0.00,

  -- Lifecycle
  status               season_payout_status NOT NULL DEFAULT 'PENDING',
  error_message        TEXT,
  started_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at         TIMESTAMPTZ,

  -- Audit: who triggered this run
  triggered_by         TEXT,

  -- Prevent running the same sport/year twice
  UNIQUE(sport, season_year)
);

CREATE INDEX idx_season_payouts_sport    ON season_payouts(sport, season_year DESC);
CREATE INDEX idx_season_payouts_status   ON season_payouts(status);
CREATE INDEX idx_season_payouts_champion ON season_payouts(champion_team_id);

-- RLS: only service role can access (admin-only table)
ALTER TABLE season_payouts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role can manage season_payouts"
  ON season_payouts FOR ALL TO service_role USING (true);

-- Add SEASON_PAYOUT to transaction_type enum
-- Must be a separate migration from any table that uses this value,
-- as PostgreSQL cannot use a newly added enum value in the same transaction.
ALTER TYPE transaction_type ADD VALUE IF NOT EXISTS 'SEASON_PAYOUT';

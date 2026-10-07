-- Owner-assigned purchases debit balances without recording organic trades or
-- triggering first-trade conversion, invite payouts or trading challenges.
ALTER TYPE public.transaction_type ADD VALUE IF NOT EXISTS 'ALLOCATION';

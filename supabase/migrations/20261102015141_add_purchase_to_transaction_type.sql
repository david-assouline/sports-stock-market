-- Shop purchases spend Sporty Coins on cosmetics. A value of its own, in its
-- own migration: a new enum value can't be used in the transaction that adds it.
ALTER TYPE public.transaction_type ADD VALUE IF NOT EXISTS 'PURCHASE';

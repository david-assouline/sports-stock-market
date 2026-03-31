-- Add MLB to sport enum
-- Must be a separate migration from the team inserts since the new
-- enum value cannot be used in the same transaction it was created in.
ALTER TYPE sport ADD VALUE IF NOT EXISTS 'MLB';

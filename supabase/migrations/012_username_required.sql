-- ============================================================================
-- MAKE USERNAME REQUIRED AND UNIQUE
-- ============================================================================

-- First, generate usernames for any existing users without one
-- Uses email prefix + random suffix to ensure uniqueness
UPDATE users
SET username = LOWER(
  REGEXP_REPLACE(
    SPLIT_PART(email, '@', 1),
    '[^a-z0-9]',
    '',
    'g'
  )
) || '_' || SUBSTRING(gen_random_uuid()::text, 1, 6)
WHERE username IS NULL;

-- Add UNIQUE constraint
ALTER TABLE users ADD CONSTRAINT users_username_unique UNIQUE (username);

-- Make username NOT NULL
ALTER TABLE users ALTER COLUMN username SET NOT NULL;

-- Update the check constraint to ensure it's still valid
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_username_check;
ALTER TABLE users ADD CONSTRAINT users_username_check
  CHECK (char_length(username) >= 3 AND char_length(username) <= 30);

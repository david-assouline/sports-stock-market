-- Accounts created before 2026-10-01 got an auto username built from their
-- email: 'user_' + first 10 alphanumerics of the local part + '_' + 6 id chars.
-- Those names show on the public leaderboard and app profiles, leaking part of
-- the player's email. Rename every handle still in that exact shape (anchored
-- on the player's own id prefix, so a chosen handle can't match) to the
-- id-only form new accounts get. Player-chosen usernames are left alone.
DO $$
DECLARE
  r RECORD;
  v_hex TEXT;
  v_new TEXT;
BEGIN
  FOR r IN
    SELECT id FROM users
    WHERE username ~ ('^user_[A-Za-z0-9]{0,10}_' || substr(id::text, 1, 6) || '$')
  LOOP
    v_hex := replace(r.id::text, '-', '');
    v_new := 'user_' || substr(v_hex, 1, 15);
    -- Usernames are unique case-insensitively; fall back if the id-only
    -- handle is already someone else's.
    IF EXISTS (SELECT 1 FROM users WHERE lower(username) = lower(v_new) AND id <> r.id) THEN
      v_new := 'u_' || substr(v_hex, 1, 18);
    END IF;
    IF EXISTS (SELECT 1 FROM users WHERE lower(username) = lower(v_new) AND id <> r.id) THEN
      RAISE EXCEPTION 'No free id-only username for user %', r.id;
    END IF;
    UPDATE users SET username = v_new WHERE id = r.id;
  END LOOP;
END;
$$;

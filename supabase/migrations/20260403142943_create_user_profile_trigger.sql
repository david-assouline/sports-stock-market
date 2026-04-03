-- Creates a DB-level trigger that auto-creates a public.users profile
-- whenever a new auth.users row is inserted. This fires regardless of
-- sign-up method (email/password, OAuth, Android, etc.) and is completely
-- independent of the email confirmation / auth callback flow.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _username TEXT;
BEGIN
  -- Use username from metadata if valid, otherwise generate one from email
  _username := NEW.raw_user_meta_data->>'username';

  IF _username IS NULL OR char_length(_username) < 3 THEN
    _username := 'user_'
      || substr(regexp_replace(split_part(NEW.email, '@', 1), '[^a-zA-Z0-9]', '', 'g'), 1, 10)
      || '_'
      || substr(NEW.id::text, 1, 6);
  END IF;

  INSERT INTO public.users (id, email, username, balance, deposits)
  VALUES (NEW.id, COALESCE(NEW.email, ''), _username, 10000, 10000)
  ON CONFLICT (id) DO NOTHING;  -- safe if callback also tries to insert

  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
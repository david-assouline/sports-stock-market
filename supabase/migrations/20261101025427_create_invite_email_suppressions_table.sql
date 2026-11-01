-- Invite email guards. Any new account could email 10 strangers a day with its
-- username in the subject, and recipients had no way to opt out. Now:
-- - only players who have made a first trade can send invite emails;
-- - at most 200 invite emails go out across everyone per 24 hours, which
--   protects the domain's sender reputation (sharing links is unaffected);
-- - a recipient can opt out with the link in the email, and is never emailed
--   an invite again.

CREATE TABLE public.invite_email_suppressions (
  email text PRIMARY KEY CHECK (email = lower(btrim(email))),
  attempt_id uuid REFERENCES public.invite_email_attempts (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.invite_email_suppressions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.invite_email_suppressions FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.invite_email_suppressions TO service_role;

CREATE INDEX IF NOT EXISTS invite_email_attempts_created_at_idx
  ON public.invite_email_attempts (created_at);

CREATE OR REPLACE FUNCTION public.reserve_invite_email(p_inviter uuid, p_email text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE v_id UUID; v_email TEXT := lower(btrim(p_email));
BEGIN
  IF v_email IS NULL OR char_length(v_email) > 254 OR v_email NOT LIKE '%@%' THEN
    RAISE EXCEPTION 'Enter a valid email address' USING ERRCODE = 'P0001';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_inviter AND has_completed_first_trade) THEN
    RAISE EXCEPTION 'Make your first trade to send invite emails. You can share your invite link any time.' USING ERRCODE = 'P0001';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('invite-player:' || p_inviter::text, 0));
  PERFORM pg_advisory_xact_lock(hashtextextended('invite-email:' || v_email, 0));
  IF EXISTS (SELECT 1 FROM users WHERE id = p_inviter AND lower(email) = v_email) THEN
    RAISE EXCEPTION 'You cannot invite yourself' USING ERRCODE = 'P0001';
  END IF;
  -- Generic on purpose: says nothing about whether this person opted out.
  IF EXISTS (SELECT 1 FROM invite_email_suppressions WHERE email = v_email) THEN
    RAISE EXCEPTION 'We can''t email an invite to this address. Share your invite link instead.' USING ERRCODE = 'P0001';
  END IF;
  IF (SELECT count(*) FROM invite_email_attempts
      WHERE inviter_id = p_inviter AND created_at > NOW() - INTERVAL '24 hours') >= 10 THEN
    RAISE EXCEPTION 'You can send 10 invites a day. Try again tomorrow.' USING ERRCODE = 'P0001';
  END IF;
  IF EXISTS (SELECT 1 FROM invite_email_attempts
      WHERE recipient = v_email AND created_at > NOW() - INTERVAL '24 hours') THEN
    RAISE EXCEPTION 'This address has already received an invite today.' USING ERRCODE = 'P0001';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('invite-global', 0));
  IF (SELECT count(*) FROM invite_email_attempts
      WHERE created_at > NOW() - INTERVAL '24 hours') >= 200 THEN
    RAISE EXCEPTION 'Invite emails are paused for today. Share your invite link instead.' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO invite_email_attempts(inviter_id, recipient) VALUES (p_inviter, v_email)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;

-- The opt-out link carries the invite's id (signed), never the address.
CREATE OR REPLACE FUNCTION public.suppress_invite_email(p_attempt uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  WITH a AS (SELECT id, recipient FROM invite_email_attempts WHERE id = p_attempt),
  ins AS (
    INSERT INTO invite_email_suppressions (email, attempt_id)
    SELECT lower(btrim(recipient)), id FROM a
    ON CONFLICT (email) DO NOTHING
  )
  SELECT EXISTS (SELECT 1 FROM a);
$function$;

REVOKE ALL ON FUNCTION public.suppress_invite_email(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.suppress_invite_email(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.reserve_invite_email(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_invite_email(uuid, text) TO service_role;

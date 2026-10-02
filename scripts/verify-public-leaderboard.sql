BEGIN;
SET LOCAL ROLE anon;
DO $$
DECLARE rows_count INTEGER; payload JSONB;
BEGIN
  SELECT count(*), COALESCE(jsonb_agg(to_jsonb(b)), '[]'::jsonb)
    INTO rows_count, payload FROM public.get_public_leaderboard() b;
  IF rows_count > 10 THEN RAISE EXCEPTION 'Public board exceeds ten rows'; END IF;
  IF payload::text ~ '"(email|user_id|is_me|is_following)"' THEN
    RAISE EXCEPTION 'Unexpected private/account fields'; END IF;
  IF EXISTS(SELECT 1 FROM public.get_public_leaderboard() WHERE username LIKE '%@%') THEN
    RAISE EXCEPTION 'Email exposed as username'; END IF;
  IF EXISTS(SELECT 1 FROM public.users) THEN
    RAISE EXCEPTION 'Anon can read raw account rows through RLS'; END IF;
  IF has_function_privilege('anon', 'public.get_leaderboard(integer,text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Authenticated board accidentally exposed'; END IF;
  RAISE NOTICE 'Anonymous public board passed: % rows', rows_count;
END $$;
ROLLBACK;

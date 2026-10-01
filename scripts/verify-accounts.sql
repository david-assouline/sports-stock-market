-- Hosted account invariants. All fixtures and writes roll back.
BEGIN;
DO $$
DECLARE a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); result jsonb;
  handle text:='acct_'||substr(replace(a::text,'-',''),1,12);
BEGIN
  INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
    (a,'account-'||a||'@example.invalid','{"username":"admin@example.com","balance":999999}'::jsonb),
    (b,'account-'||b||'@example.invalid','{}'::jsonb);
  IF (SELECT balance FROM users WHERE id=a)<>1000 OR
     (SELECT onboarded_at FROM users WHERE id=a) IS NOT NULL OR
     (SELECT username FROM users WHERE id=a)='admin@example.com' THEN RAISE EXCEPTION 'Unsafe signup metadata/onboarding'; END IF;
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  result:=update_player_account(' '||handle||' ','hockey');
  IF result->>'username'<>handle OR result->>'avatar_key'<>'hockey' OR result->>'onboarded_at' IS NULL THEN RAISE EXCEPTION 'Profile update failed'; END IF;
  BEGIN
    PERFORM update_player_account('bad@email','hockey');
    RAISE EXCEPTION 'Invalid username accepted' USING ERRCODE='P0002';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
  BEGIN
    PERFORM update_player_account(handle,'unknown');
    RAISE EXCEPTION 'Invalid avatar accepted' USING ERRCODE='P0002';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
  BEGIN
    UPDATE users SET balance=9999 WHERE id=a;
    RAISE EXCEPTION 'Direct balance update allowed' USING ERRCODE='P0002';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    UPDATE users SET username='bypass' WHERE id=a;
    RAISE EXCEPTION 'Direct username update allowed' USING ERRCODE='P0002';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub',b::text,true);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM update_player_account(upper(handle),'soccer');
    RAISE EXCEPTION 'Case-insensitive collision accepted' USING ERRCODE='P0002';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
  IF get_player_avatars(ARRAY[a])->>a::text<>'hockey' OR get_player_profile(a)->>'avatar_key'<>'hockey' THEN RAISE EXCEPTION 'Public avatar missing'; END IF;
  IF get_account_profile()->>'id'<>b::text THEN RAISE EXCEPTION 'Own profile scope failed'; END IF;
  RESET ROLE;
  IF (SELECT balance FROM users WHERE id=a)<>1000 THEN RAISE EXCEPTION 'Editing changed balance'; END IF;
  IF has_function_privilege('anon','update_player_account(text,text)','EXECUTE') THEN RAISE EXCEPTION 'Anonymous editing allowed'; END IF;
END;
$$;
ROLLBACK;

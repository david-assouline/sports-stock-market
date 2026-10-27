-- Hosted regression fixtures for the Daily Draft. Everything rolls back. An
-- exception names the first rule that failed.
--   supabase db query --linked -f scripts/verify-drafts.sql
BEGIN;
DO $$
DECLARE a UUID:=gen_random_uuid(); tok UUID:=gen_random_uuid(); tok2 UUID:=gen_random_uuid();
  x JSONB; y JSONB; r JSONB; spin JSONB; d1 UUID; d2 UUID; d3 UUID; team_a UUID; team_b UUID;
  other UUID; t0 TIMESTAMPTZ:=NOW()-INTERVAL '30 hours'; n INT; pool_ok BOOLEAN;
BEGIN
  -- Privileges: three RPCs for everyone, claiming for accounts, nothing else.
  IF NOT has_function_privilege('anon','public.start_draft(uuid)','EXECUTE')
    OR NOT has_function_privilege('anon','public.pick_draft(uuid,uuid,integer,uuid)','EXECUTE')
    OR NOT has_function_privilege('anon','public.get_draft(uuid)','EXECUTE')
    OR has_function_privilege('anon','public.claim_drafts(uuid)','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.claim_drafts(uuid)','EXECUTE')
    OR has_function_privilege('authenticated','public.draft_settle(date)','EXECUTE')
    OR has_function_privilege('anon','public.draft_draw_spins()','EXECUTE')
    OR has_table_privilege('anon','public.drafts','SELECT')
    OR has_table_privilege('authenticated','public.drafts','SELECT') THEN
    RAISE EXCEPTION 'Draft privileges are wrong'; END IF;

  SELECT count(DISTINCT sport)>0 INTO pool_ok FROM (
    SELECT sport FROM gift_pool_teams() GROUP BY sport HAVING count(*)>=3) s;
  IF NOT pool_ok THEN RAISE NOTICE 'No sport in season: spin checks skipped'; END IF;

  IF pool_ok THEN
    -- Idempotent start: same draft, same spins, every time.
    PERFORM set_config('request.jwt.claim.sub','',true);
    PERFORM set_config('request.headers','{"x-forwarded-for":"203.0.113.77, 10.0.0.1"}',true);
    SET LOCAL ROLE anon;
    x:=start_draft(tok);
    y:=start_draft(tok);
    RESET ROLE;
    IF x->>'id'<>y->>'id' OR x->'spins'<>y->'spins' THEN RAISE EXCEPTION 'Start rerolled: % %',x,y; END IF;
    IF jsonb_array_length(x->'spins')<>5 OR (x->>'submitted')::boolean OR jsonb_array_length(x->'picks')<>0 THEN
      RAISE EXCEPTION 'Bad fresh draft: %',x; END IF;
    IF (x->>'day')::date<>(NOW() AT TIME ZONE 'America/New_York')::date THEN RAISE EXCEPTION 'Draft day is not New York'; END IF;
    -- Each spin: three teams, one sport, favorite ≥ middle ≥ long shot, all ≥ 0.50.
    FOR spin IN SELECT * FROM jsonb_array_elements(x->'spins') LOOP
      IF jsonb_array_length(spin->'teams')<>3
        OR EXISTS(SELECT 1 FROM jsonb_array_elements(spin->'teams') t WHERE t->>'sport'<>spin->>'sport'
          OR (t->>'price')::numeric<0.5)
        OR (spin->'teams'->0->>'band')<>'favorite' OR (spin->'teams'->1->>'band')<>'middle'
        OR (spin->'teams'->2->>'band')<>'longshot'
        OR (spin->'teams'->0->>'price')::numeric<(spin->'teams'->1->>'price')::numeric
        OR (spin->'teams'->1->>'price')::numeric<(spin->'teams'->2->>'price')::numeric THEN
        RAISE EXCEPTION 'Bad spin: %',spin; END IF;
    END LOOP;
    d1:=(x->>'id')::uuid;

    SET LOCAL ROLE anon;
    -- Can't pick outside the spin, out of order, or with someone else's token.
    SELECT (t->>'teamId')::uuid INTO other FROM jsonb_array_elements(x->'spins'->1->'teams') t
    WHERE NOT (x->'spins'->0->'teams') @> jsonb_build_array(jsonb_build_object('teamId',t->>'teamId')) LIMIT 1;
    IF other IS NOT NULL THEN
      BEGIN
        PERFORM pick_draft(d1,tok,1,other);
        RAISE EXCEPTION 'Picked a team outside the spin' USING ERRCODE='P0002';
      EXCEPTION WHEN raise_exception THEN NULL; END;
    END IF;
    BEGIN
      PERFORM pick_draft(d1,tok,2,(x->'spins'->1->'teams'->0->>'teamId')::uuid);
      RAISE EXCEPTION 'Picked out of order' USING ERRCODE='P0002';
    EXCEPTION WHEN raise_exception THEN NULL; END;
    BEGIN
      PERFORM pick_draft(d1,tok2,1,(x->'spins'->0->'teams'->0->>'teamId')::uuid);
      RAISE EXCEPTION 'Picked with another token' USING ERRCODE='P0002';
    EXCEPTION WHEN raise_exception THEN NULL; END;
    BEGIN
      PERFORM pick_draft(d1,tok,1,gen_random_uuid());
      RAISE EXCEPTION 'Picked an unknown team' USING ERRCODE='P0002';
    EXCEPTION WHEN raise_exception THEN NULL; END;

    -- Five picks submit; repeating a pick is a no-op; changing one isn't allowed.
    FOR i IN 1..5 LOOP
      r:=pick_draft(d1,tok,i,(x->'spins'->(i-1)->'teams'->((i-1)%3)->>'teamId')::uuid);
      IF (r->>'submitted')::boolean<>(i=5) THEN RAISE EXCEPTION 'Submitted at pick %',i; END IF;
    END LOOP;
    r:=pick_draft(d1,tok,1,(x->'spins'->0->'teams'->0->>'teamId')::uuid);
    BEGIN
      PERFORM pick_draft(d1,tok,1,(x->'spins'->0->'teams'->1->>'teamId')::uuid);
      RAISE EXCEPTION 'Changed a pick' USING ERRCODE='P0002';
    EXCEPTION WHEN raise_exception THEN NULL; END;
    r:=get_draft(d1);
    IF r->>'status'<>'live' OR jsonb_array_length(r->'picks')<>5 OR (r->'picks'->2->>'band')<>'longshot'
      OR (r->>'players')::int<1 THEN RAISE EXCEPTION 'Bad live result: %',r; END IF;
    -- Starting again today returns the finished draft, not a new one.
    IF start_draft(tok)->>'id'<>d1::text THEN RAISE EXCEPTION 'Second draft on one day'; END IF;
    BEGIN
      PERFORM count(*) FROM drafts;
      RAISE EXCEPTION 'Drafts readable' USING ERRCODE='P0002';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    BEGIN
      PERFORM claim_drafts(tok);
      RAISE EXCEPTION 'Guest claimed drafts' USING ERRCODE='P0002';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    RESET ROLE;

    -- Guest limit: 10 new drafts per network per day (tok was the first).
    SET LOCAL ROLE anon;
    FOR i IN 2..10 LOOP PERFORM start_draft(gen_random_uuid()); END LOOP;
    BEGIN
      PERFORM start_draft(gen_random_uuid());
      RAISE EXCEPTION 'Network limit not applied' USING ERRCODE='P0002';
    EXCEPTION WHEN raise_exception THEN NULL; END;
    -- Another network is unaffected.
    PERFORM set_config('request.headers','{"x-forwarded-for":"198.51.100.4"}',true);
    d2:=(start_draft(tok2)->>'id')::uuid;
    IF get_draft(d2)->>'status'<>'open' OR get_draft(d2) ? 'picks' THEN RAISE EXCEPTION 'Open draft leaked picks'; END IF;
    RESET ROLE;

    -- A new account brings today's guest draft along, once.
    INSERT INTO auth.users(id,email) VALUES(a,'qa-'||a||'@example.invalid');
    PERFORM set_config('request.jwt.claim.sub',a::text,true);
    SET LOCAL ROLE authenticated;
    IF start_draft(tok2)->>'id'<>d2::text THEN RAISE EXCEPTION 'Signed-in start ignored the guest draft'; END IF;
    IF start_draft(NULL)->>'id'<>d2::text THEN RAISE EXCEPTION 'Account lost its draft'; END IF;
    -- tok's draft is today too, and the account already has today's.
    IF claim_drafts(tok)<>0 THEN RAISE EXCEPTION 'Claimed a second draft for one day'; END IF;
    RESET ROLE;
    INSERT INTO drafts(day,token,client_key,spins) VALUES(CURRENT_DATE-3,tok,'qa','[0,0,0,0,0]');
    SET LOCAL ROLE authenticated;
    IF claim_drafts(tok)<>1 OR claim_drafts(tok)<>0 THEN RAISE EXCEPTION 'Earlier guest draft not claimed once'; END IF;
    RESET ROLE;
    PERFORM set_config('request.jwt.claim.sub','',true);
  END IF;

  -- Scoring with known prices. Team A: picked at 10, 12 at pick+24h, 15 now.
  -- Team B: picked at 5, 4 since before the pick.
  SELECT team_id INTO team_a FROM team_prices ORDER BY team_id LIMIT 1;
  SELECT team_id INTO team_b FROM team_prices WHERE team_id<>team_a ORDER BY team_id LIMIT 1;
  DELETE FROM team_price_history WHERE team_id IN (team_a,team_b);
  INSERT INTO team_price_history(team_id,championship_win_probability,price,timestamp) VALUES
    (team_a,0.1,10,NOW()-INTERVAL '50 hours'),(team_a,0.1,12,NOW()-INTERVAL '8 hours');
  UPDATE team_prices SET current_price=15,last_updated=NOW()-INTERVAL '1 hour' WHERE team_id=team_a;
  UPDATE team_prices SET current_price=4,last_updated=NOW()-INTERVAL '40 hours' WHERE team_id=team_b;
  IF draft_price_at(team_a,t0)<>10 OR draft_price_at(team_a,t0+INTERVAL '24 hours')<>12
    OR draft_price_at(team_a,NOW())<>15 OR draft_price_at(team_b,t0+INTERVAL '24 hours')<>4 THEN
    RAISE EXCEPTION 'Price at a moment is wrong'; END IF;

  INSERT INTO drafts(day,token,client_key,spins,picks,pick_prices,pick_times,submitted_at,created_at) VALUES
    ('2000-01-01',gen_random_uuid(),'qa','[0,0,0,0,0]',ARRAY[team_a,team_b,team_a,team_b,team_a],
     ARRAY[10,5,10,5,10],ARRAY[t0,t0,t0,t0,t0],t0,t0) RETURNING id INTO d1;
  INSERT INTO drafts(day,token,client_key,spins,picks,pick_prices,pick_times,submitted_at,created_at) VALUES
    ('2000-01-01',gen_random_uuid(),'qa','[0,0,0,0,0]',ARRAY[team_b,team_b,team_b,team_b,team_b],
     ARRAY[5,5,5,5,5],ARRAY[t0,t0,t0,t0,t0],t0,t0) RETURNING id INTO d2;
  -- Live: picked an hour ago at 10, 15 now.
  INSERT INTO drafts(day,token,client_key,spins,picks,pick_prices,pick_times,submitted_at) VALUES
    ('2000-01-02',gen_random_uuid(),'qa','[0,0,0,0,0]',ARRAY[team_a,team_a,team_a,team_a,team_a],
     ARRAY[10,10,10,10,10],array_fill(NOW()-INTERVAL '1 hour',ARRAY[5]),NOW()-INTERVAL '1 hour') RETURNING id INTO d3;

  SET LOCAL ROLE anon;
  r:=get_draft(d1);
  y:=get_draft(d2);
  x:=get_draft(d3);
  RESET ROLE;
  IF r->>'status'<>'final' OR (r->>'returnPct')::numeric<>4 OR (r->>'percentile')::int<>100
    OR (r->>'players')::int<>2 OR (r->'picks'->0->>'endPrice')::numeric<>12 THEN
    RAISE EXCEPTION 'Final score wrong: %',r; END IF;
  IF (y->>'returnPct')::numeric<>-20 OR (y->>'percentile')::int<>0 THEN RAISE EXCEPTION 'Low score wrong: %',y; END IF;
  IF x->>'status'<>'live' OR (x->>'returnPct')::numeric<>50 OR x->'percentile'<>'null'::jsonb THEN
    RAISE EXCEPTION 'Live score wrong: %',x; END IF;
  -- Settled once: later price moves don't change a final score.
  UPDATE team_prices SET current_price=1,last_updated=NOW() WHERE team_id IN (team_a,team_b);
  IF (get_draft(d1)->>'returnPct')::numeric<>4 THEN RAISE EXCEPTION 'Final score moved'; END IF;
  SELECT count(*) INTO n FROM drafts WHERE day='2000-01-01' AND settled_at IS NOT NULL;
  IF n<>2 THEN RAISE EXCEPTION 'Day not settled together: %',n; END IF;
END;
$$;
SELECT 'drafts: all checks passed' AS result;
ROLLBACK;

-- Hosted regression fixtures for "Call it" (calls, make_call, get_call).
-- Everything rolls back. An exception names the first rule that failed.
--   supabase db query --linked -f scripts/verify-call-it.sql
BEGIN;

-- One past call on fixture game `qa-call-<user>-<days ago>`. Outcome:
-- 'home' / 'away' (that side wins), 'tie', or 'none' (no result yet).
CREATE FUNCTION pg_temp.qa_call(p_user UUID,p_ago INTEGER,p_pick_home BOOLEAN,p_outcome TEXT,p_home UUID,p_away UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE hn TEXT; an TEXT; gid TEXT:='qa-call-'||p_user||'-'||p_ago;
  today DATE:=(NOW() AT TIME ZONE 'America/New_York')::date;
BEGIN
  SELECT full_name INTO hn FROM teams WHERE teams.id=p_home;
  SELECT full_name INTO an FROM teams WHERE teams.id=p_away;
  INSERT INTO games(id,sport_title,commence_time,completed,home_team,away_team,scores)
  SELECT gid,t.sport::text,NOW()-make_interval(days=>p_ago),p_outcome<>'none',hn,an,
    CASE p_outcome
      WHEN 'home' THEN jsonb_build_array(jsonb_build_object('name',hn,'score','5'),jsonb_build_object('name',an,'score','3'))
      WHEN 'away' THEN jsonb_build_array(jsonb_build_object('name',hn,'score','2'),jsonb_build_object('name',an,'score','4'))
      WHEN 'tie' THEN jsonb_build_array(jsonb_build_object('name',hn,'score','3'),jsonb_build_object('name',an,'score','3'))
    END
  FROM teams t WHERE t.id=p_home;
  INSERT INTO calls(user_id,day,game_id,home_team_id,away_team_id,pick_team_id,kickoff)
  VALUES(p_user,today-p_ago,gid,p_home,p_away,CASE WHEN p_pick_home THEN p_home ELSE p_away END,
    NOW()-make_interval(days=>p_ago));
END;
$$;

DO $$
DECLARE a UUID:=gen_random_uuid(); b UUID:=gen_random_uuid();
  today DATE:=(NOW() AT TIME ZONE 'America/New_York')::date;
  h UUID; w UUID; other UUID; x JSONB; ok BOOLEAN; n INTEGER; gift game_rewards%ROWTYPE; i INTEGER;
BEGIN
  -- Privileges.
  IF has_function_privilege('anon','public.get_call()','EXECUTE')
    OR has_function_privilege('anon','public.make_call(uuid)','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.get_call()','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.make_call(uuid)','EXECUTE')
    OR has_function_privilege('authenticated','public.call_settle(uuid)','EXECUTE')
    OR has_function_privilege('authenticated','public.call_reward(uuid)','EXECUTE')
    OR has_function_privilege('authenticated','public.call_runs(uuid)','EXECUTE')
    OR has_function_privilege('authenticated','public.call_team_json(uuid)','EXECUTE')
    OR has_table_privilege('authenticated','public.calls','INSERT')
    OR has_table_privilege('authenticated','public.calls','UPDATE')
    OR has_table_privilege('anon','public.calls','SELECT') THEN
    RAISE EXCEPTION 'Privileges are wrong'; END IF;

  SELECT id INTO h FROM teams WHERE sport='NFL' ORDER BY full_name LIMIT 1;
  SELECT id INTO w FROM teams WHERE sport='NFL' ORDER BY full_name OFFSET 1 LIMIT 1;
  SELECT id INTO other FROM teams WHERE sport='NFL' ORDER BY full_name OFFSET 2 LIMIT 1;
  INSERT INTO auth.users(id,email) VALUES(a,'qa-'||a||'@example.invalid'),(b,'qa-'||b||'@example.invalid');

  -- Today's featured game: a fixture two hours out.
  DELETE FROM game_featured_days WHERE day=today;
  INSERT INTO games(id,sport_title,commence_time,completed,home_team,away_team)
  SELECT 'qa-call-today','NFL',NOW()+INTERVAL '2 hours',false,hh.full_name,ww.full_name FROM teams hh,teams ww WHERE hh.id=h AND ww.id=w;
  INSERT INTO game_featured_days(day,game_id,home_team_id,away_team_id,kickoff)
  VALUES(today,'qa-call-today',h,w,NOW()+INTERVAL '2 hours');

  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  x:=get_call();
  IF x->'featured'->'home'->>'id'<>h::text OR x->'featured'->'away'->>'id'<>w::text
    OR (x->'featured'->>'locked')::boolean OR (x->'featured'->>'lockSeconds')::int NOT BETWEEN 7000 AND 7200
    OR x->>'pick' IS NOT NULL OR (x->>'streak')::int<>0 OR (x->'next'->>'at')::int<>3 THEN
    RAISE EXCEPTION 'Fresh state wrong: %',x; END IF;

  -- One per day, changeable before kickoff, only the two teams.
  x:=make_call(h);
  IF x->>'pick'<>h::text THEN RAISE EXCEPTION 'First pick not stored: %',x; END IF;
  x:=make_call(w);
  IF x->>'pick'<>w::text THEN RAISE EXCEPTION 'Pick not changeable before kickoff: %',x; END IF;
  SELECT count(*) INTO n FROM calls WHERE user_id=a;
  IF n<>1 THEN RAISE EXCEPTION 'More than one call a day: %',n; END IF;
  BEGIN PERFORM make_call(other); ok:=false; EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Picked a team not in the game'; END IF;
  BEGIN PERFORM make_call(NULL); ok:=false; EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Picked no team'; END IF;

  -- No client writes; owner-only reads.
  BEGIN
    INSERT INTO calls(user_id,day,game_id,home_team_id,away_team_id,pick_team_id,kickoff)
    VALUES(a,today-1,'x',h,w,h,NOW()-INTERVAL '1 day'); ok:=false;
  EXCEPTION WHEN insufficient_privilege THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Client could write a call'; END IF;
  BEGIN UPDATE calls SET result='win' WHERE user_id=a; ok:=false;
  EXCEPTION WHEN insufficient_privilege THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Client could settle a call'; END IF;
  IF (SELECT count(*) FROM calls)<>1 THEN RAISE EXCEPTION 'Owner cannot read own call'; END IF;
  PERFORM set_config('request.jwt.claim.sub',b::text,true);
  IF (SELECT count(*) FROM calls WHERE user_id=a)<>0 THEN RAISE EXCEPTION 'Read someone else''s call'; END IF;
  RESET ROLE;

  -- Kickoff lock: no new pick or change once the game starts.
  UPDATE game_featured_days SET kickoff=NOW()-INTERVAL '1 minute' WHERE day=today;
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  BEGIN PERFORM make_call(h); ok:=false; EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Changed a pick after kickoff'; END IF;
  x:=get_call();
  IF NOT (x->'featured'->>'locked')::boolean OR x->>'pick'<>w::text THEN RAISE EXCEPTION 'Lock state wrong: %',x; END IF;
  PERFORM set_config('request.jwt.claim.sub',b::text,true);
  BEGIN PERFORM make_call(h); ok:=false; EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'New call after kickoff'; END IF;
  RESET ROLE;
  UPDATE game_featured_days SET kickoff=NOW()+INTERVAL '2 hours' WHERE day=today;

  -- Win, win, a skipped day, a tie and a timeout (void) don't break a run.
  PERFORM pg_temp.qa_call(a,12,true,'home',h,w);
  PERFORM pg_temp.qa_call(a,11,false,'away',h,w);
  PERFORM pg_temp.qa_call(a,9,true,'tie',h,w);
  PERFORM pg_temp.qa_call(a,8,true,'none',h,w);
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  x:=get_call();
  RESET ROLE;
  IF (x->>'streak')::int<>2 OR (x->>'granted')::int<>0 THEN RAISE EXCEPTION 'Two wins should be a streak of 2: %',x; END IF;
  IF (SELECT result FROM calls WHERE user_id=a AND day=today-12)<>'win'
    OR (SELECT result FROM calls WHERE user_id=a AND day=today-11)<>'win' THEN RAISE EXCEPTION 'Wins not settled'; END IF;
  IF NOT EXISTS(SELECT 1 FROM calls WHERE user_id=a AND day=today-9 AND result='void' AND home_score=3 AND away_score=3)
    THEN RAISE EXCEPTION 'Tie not void'; END IF;
  IF NOT EXISTS(SELECT 1 FROM calls WHERE user_id=a AND day=today-8 AND result='void' AND home_score IS NULL)
    THEN RAISE EXCEPTION 'Unresolved game not void after 3 days'; END IF;
  IF EXISTS(SELECT 1 FROM calls WHERE user_id=a AND day=today AND result IS NOT NULL)
    THEN RAISE EXCEPTION 'Today''s call settled before kickoff'; END IF;

  -- Third win pays the 3 milestone once, straight into the inbox.
  PERFORM pg_temp.qa_call(a,7,true,'home',h,w);
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  x:=get_call();
  IF (x->>'streak')::int<>3 OR (x->>'granted')::int<>1 OR (x->'next'->>'at')::int<>7 THEN
    RAISE EXCEPTION '3 in a row not paid: %',x; END IF;
  x:=get_call();
  RESET ROLE;
  IF (x->>'granted')::int<>0 THEN RAISE EXCEPTION 'Milestone paid twice'; END IF;
  SELECT * INTO gift FROM game_rewards WHERE user_id=a AND key='call-streak-3:'||(today-12);
  IF gift.id IS NULL OR gift.kind<>'call' OR gift.claimed_at IS NULL OR (gift.share->>'quantity')::int<>1
    OR NOT EXISTS(SELECT 1 FROM transactions WHERE id=gift.transaction_id AND type='BONUS' AND amount=0) THEN
    RAISE EXCEPTION 'Milestone gift wrong: %',row_to_json(gift); END IF;
  IF (SELECT count(*) FROM game_rewards WHERE user_id=a AND kind='call')<>1 THEN RAISE EXCEPTION 'Extra call gifts'; END IF;

  -- A wrong call breaks it; a new run earns the 3 again.
  PERFORM pg_temp.qa_call(a,6,true,'away',h,w);
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  x:=get_call();
  RESET ROLE;
  IF (x->>'streak')::int<>0 OR (x->>'best')::int<>3 OR (SELECT result FROM calls WHERE user_id=a AND day=today-6)<>'loss' THEN
    RAISE EXCEPTION 'Loss did not break the streak: %',x; END IF;
  PERFORM pg_temp.qa_call(a,5,true,'home',h,w);
  PERFORM pg_temp.qa_call(a,4,false,'away',h,w);
  PERFORM pg_temp.qa_call(a,3,true,'home',h,w);
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  x:=get_call();
  RESET ROLE;
  IF (x->>'streak')::int<>3 OR (x->>'granted')::int<>1
    OR NOT EXISTS(SELECT 1 FROM game_rewards WHERE user_id=a AND key='call-streak-3:'||(today-5)) THEN
    RAISE EXCEPTION 'New run did not earn the 3 again: %',x; END IF;

  -- A call still waiting holds later wins back; once it settles as a loss
  -- the streak restarts after it.
  PERFORM pg_temp.qa_call(a,2,true,'none',h,w);
  PERFORM pg_temp.qa_call(a,1,true,'home',h,w);
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  x:=get_call();
  RESET ROLE;
  IF (x->>'streak')::int<>3 OR (x->'pending'->>'day')::date<>today-2 OR (x->'last'->>'day')::date<>today-1
    OR x->'last'->>'result'<>'win' OR (SELECT result FROM calls WHERE user_id=a AND day=today-2) IS NOT NULL THEN
    RAISE EXCEPTION 'Pending call handled wrong: %',x; END IF;
  UPDATE games SET completed=true,scores=jsonb_build_array(
    jsonb_build_object('name',home_team,'score','1'),jsonb_build_object('name',away_team,'score','7'))
  WHERE id='qa-call-'||a||'-2';
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  x:=get_call();
  RESET ROLE;
  IF (x->>'streak')::int<>1 OR (x->>'granted')::int<>0 OR x->'pending'<>'null'::jsonb AND x->'pending' IS NOT NULL
    OR (SELECT result FROM calls WHERE user_id=a AND day=today-2)<>'loss' THEN
    RAISE EXCEPTION 'Late loss handled wrong: %',x; END IF;

  -- 7 and 15 pay 2 and 5 shares; keyed to the run's first call.
  FOR i IN REVERSE 30..24 LOOP PERFORM pg_temp.qa_call(b,i,true,'home',h,w); END LOOP;
  PERFORM set_config('request.jwt.claim.sub',b::text,true);
  SET LOCAL ROLE authenticated;
  x:=get_call();
  RESET ROLE;
  IF (x->>'streak')::int<>7 OR (x->>'granted')::int<>2 OR (x->'next'->>'at')::int<>15 THEN RAISE EXCEPTION '7 in a row wrong: %',x; END IF;
  IF (SELECT (share->>'quantity')::int FROM game_rewards WHERE user_id=b AND key='call-streak-7:'||(today-30))<>2
    THEN RAISE EXCEPTION '7 milestone not 2 shares'; END IF;
  FOR i IN REVERSE 23..16 LOOP PERFORM pg_temp.qa_call(b,i,true,'home',h,w); END LOOP;
  PERFORM set_config('request.jwt.claim.sub',b::text,true);
  SET LOCAL ROLE authenticated;
  x:=get_call();
  RESET ROLE;
  IF (x->>'streak')::int<>15 OR (x->>'granted')::int<>1 OR x->'next'<>'null'::jsonb AND x->'next' IS NOT NULL THEN
    RAISE EXCEPTION '15 in a row wrong: %',x; END IF;
  IF (SELECT (share->>'quantity')::int FROM game_rewards WHERE user_id=b AND key='call-streak-15:'||(today-30))<>5
    THEN RAISE EXCEPTION '15 milestone not 5 shares'; END IF;
  IF (SELECT count(*) FROM game_rewards WHERE user_id=b AND kind='call')<>3 THEN RAISE EXCEPTION 'Wrong number of call gifts for b'; END IF;

  RAISE NOTICE 'Call it: all checks passed';
END;
$$;

SELECT 'Call it: all checks passed' AS result;
ROLLBACK;

-- Hosted regression fixtures for daily quests, the featured matchup, guest
-- gifts, friend streaks, friend picks and sending a share. Everything rolls
-- back. An exception names the first rule that failed.
--   supabase db query --linked -f scripts/verify-game-social.sql
BEGIN;
DO $$
DECLARE a UUID:=gen_random_uuid(); b UUID:=gen_random_uuid(); c UUID:=gen_random_uuid(); d UUID:=gen_random_uuid();
  tok UUID:=gen_random_uuid(); tok2 UUID:=gen_random_uuid(); x JSONB; y JSONB; st JSONB; today DATE;
  team UUID; elite UUID; hits INTEGER; n INTEGER; gift game_rewards%ROWTYPE; offer JSONB; pick friend_picks%ROWTYPE;
  sent_team UUID; held INTEGER; idle UUID;
BEGIN
  -- The weighted race picks a weight-3 item 3/5 of the time among (3,1,1).
  SELECT count(*) FILTER (WHERE w=3) INTO hits FROM (
    SELECT (SELECT v.w FROM (VALUES (3),(1),(1)) v(w) ORDER BY -ln(1-random())/v.w+0*g LIMIT 1) AS w
    FROM generate_series(1,20000) g) s;
  IF hits NOT BETWEEN 11600 AND 12400 THEN RAISE EXCEPTION 'Weighted draw is off: % of 20000',hits; END IF;

  -- Privileges.
  IF NOT has_function_privilege('anon','public.draw_guest_gift(uuid)','EXECUTE')
    OR has_function_privilege('anon','public.claim_guest_gift(uuid)','EXECUTE')
    OR has_function_privilege('anon','public.record_quest(text,uuid)','EXECUTE')
    OR has_function_privilege('anon','public.send_gift_share(uuid,uuid)','EXECUTE')
    OR has_function_privilege('authenticated','public.gift_insert(uuid,text,text,text,integer,uuid,jsonb,boolean)','EXECUTE')
    OR has_function_privilege('authenticated','public.game_quest_refresh(uuid)','EXECUTE')
    OR has_function_privilege('authenticated','public.offer_friend_pick(uuid)','EXECUTE')
    OR has_function_privilege('authenticated','public.game_featured(date)','EXECUTE') THEN
    RAISE EXCEPTION 'Function privileges are wrong'; END IF;

  -- Guest gift: same team on every ask, Epic+, nothing granted yet.
  PERFORM set_config('request.jwt.claim.sub','',true);
  SET LOCAL ROLE anon;
  x:=draw_guest_gift(tok);
  y:=draw_guest_gift(tok);
  RESET ROLE;
  IF x->>'teamId'<>y->>'teamId' OR (x->>'minPrice')::numeric<>5 AND (x->>'pool')::int>0 AND (x->>'price')::numeric<5 THEN
    RAISE EXCEPTION 'Guest draw changed or ignored Epic-first: % %',x,y; END IF;
  IF (x->>'minPrice')::numeric=5 AND (x->>'price')::numeric<5 THEN RAISE EXCEPTION 'Guest draw under Epic'; END IF;

  INSERT INTO auth.users(id,email) VALUES(a,'qa-'||a||'@example.invalid'),(b,'qa-'||b||'@example.invalid'),
    (c,'qa-'||c||'@example.invalid'),(d,'qa-'||d||'@example.invalid');
  UPDATE users SET onboarded_at=NOW() WHERE id IN (a,b,c,d);
  UPDATE users SET created_at=NOW()-INTERVAL '1 day' WHERE id=c;

  PERFORM set_config('request.jwt.claim.sub',c::text,true);
  SET LOCAL ROLE authenticated;
  IF claim_guest_gift(tok)->>'status'<>'existing' THEN RAISE EXCEPTION 'Older account claimed a guest gift'; END IF;
  PERFORM set_config('request.jwt.claim.sub',d::text,true);
  IF claim_guest_gift(tok)->>'status'<>'granted' THEN RAISE EXCEPTION 'New account could not claim'; END IF;
  IF claim_guest_gift(tok)->>'status'<>'claimed' THEN RAISE EXCEPTION 'Second claim not idempotent'; END IF;
  RESET ROLE;
  SELECT * INTO gift FROM game_rewards WHERE user_id=d AND key='guest';
  IF gift.share->>'teamId'<>x->>'teamId' OR gift.seen_at IS NULL OR gift.kind<>'guest'
    OR NOT EXISTS(SELECT 1 FROM holdings WHERE user_id=d AND team_id=(x->>'teamId')::uuid AND quantity=1)
    OR NOT EXISTS(SELECT 1 FROM transactions WHERE id=gift.transaction_id AND type='BONUS' AND amount=0) THEN
    RAISE EXCEPTION 'Guest gift not granted as drawn'; END IF;
  PERFORM set_config('request.jwt.claim.sub','',true);
  SET LOCAL ROLE anon;
  PERFORM draw_guest_gift(tok2);
  PERFORM set_config('request.jwt.claim.sub',d::text,true);
  SET LOCAL ROLE authenticated;
  IF claim_guest_gift(tok2)->>'status'<>'used' THEN RAISE EXCEPTION 'Account claimed two guest gifts'; END IF;
  BEGIN
    PERFORM draw_guest_gift(gen_random_uuid());
    RAISE EXCEPTION 'Signed-in player drew a guest gift' USING ERRCODE='P0002';
  EXCEPTION WHEN raise_exception THEN NULL; END;
  BEGIN
    PERFORM count(*) FROM guest_gifts;
    RAISE EXCEPTION 'Guest gifts readable' USING ERRCODE='P0002';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  -- Quests: three a day, server-checked, kickoff unlock, then the gift.
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  st:=sync_game_layer('America/Toronto',true);
  today:=(NOW() AT TIME ZONE 'America/Toronto')::date;
  IF jsonb_array_length(st->'quests'->'items')<>3 THEN RAISE EXCEPTION 'Not three quests: %',st->'quests'; END IF;
  RESET ROLE;
  SELECT t.id INTO team FROM teams t WHERE team_plays_on(t.id,today,'America/Toronto') LIMIT 1;
  IF team IS NULL THEN RAISE NOTICE 'No game today: team quest checks skipped'; END IF;
  SELECT t.id INTO idle FROM teams t WHERE NOT team_plays_on(t.id,today,'America/Toronto') LIMIT 1;
  UPDATE game_quest_days SET quests=ARRAY['team-today','movers','trade'],done='{}' WHERE user_id=a AND day=today;
  SET LOCAL ROLE authenticated;
  st:=record_quest('team-today',idle);
  IF (st->'quests'->'items'->0->>'done')::boolean THEN RAISE EXCEPTION 'Team without a game counted'; END IF;
  st:=record_quest('friend',b);
  IF st->'quests'->'items' @> '[{"key":"friend"}]' THEN RAISE EXCEPTION 'Quest outside today’s set added'; END IF;
  IF team IS NOT NULL THEN st:=record_quest('team-today',team); END IF;
  st:=record_quest('movers');
  IF NOT (st->'quests'->'items'->1->>'done')::boolean OR (st->'quests'->>'completed')::boolean THEN
    RAISE EXCEPTION 'Movers quest wrong or set completed early: %',st->'quests'; END IF;
  RESET ROLE;
  SELECT t.id INTO team FROM teams t JOIN team_prices tp ON tp.team_id=t.id WHERE NOT t.is_locked AND tp.current_price BETWEEN 1 AND 50 LIMIT 1;
  UPDATE game_quest_days SET done=ARRAY['team-today','movers'] WHERE user_id=a AND day=today;
  SET LOCAL ROLE authenticated;
  PERFORM execute_buy(team,1);
  st:=sync_game_layer('America/Toronto',false);
  IF NOT (st->'quests'->>'completed')::boolean THEN RAISE EXCEPTION 'Trade did not finish the set: %',st->'quests'; END IF;
  RESET ROLE;
  IF EXISTS(SELECT 1 FROM game_featured_days f WHERE f.day=today AND f.kickoff>NOW())
    AND ((st->'quests'->>'rewarded')::boolean OR (st->'quests'->>'unlock_seconds')::int<=0) THEN
    RAISE EXCEPTION 'Bonus gift did not wait for kickoff'; END IF;
  UPDATE game_quest_days SET unlocks_at=NOW()-INTERVAL '1 minute' WHERE user_id=a AND day=today;
  SET LOCAL ROLE authenticated;
  st:=sync_game_layer('America/Toronto',false);
  RESET ROLE;
  SELECT * INTO gift FROM game_rewards WHERE user_id=a AND key='quest:'||today;
  IF NOT FOUND OR gift.kind<>'quest' OR (gift.share IS NOT NULL AND gift.claimed_at IS NULL) THEN
    RAISE EXCEPTION 'Quest bonus gift missing'; END IF;
  -- Featured weights in a snapshot add up.
  FOR x IN SELECT share FROM game_rewards WHERE user_id=a AND share ? 'featured' LOOP
    SELECT sum(v::int) INTO n FROM jsonb_each_text(x->'tierWeights') e(k,v);
    IF n<>(x->>'poolWeight')::int OR (x->>'poolWeight')::int<>(x->>'pool')::int
        +((x->'featured'->>'weight')::int-1)*jsonb_array_length(x->'featured'->'teamIds') THEN
      RAISE EXCEPTION 'Featured weights inconsistent: %',x; END IF;
  END LOOP;
  -- Monthly: 20 finished sets earn the month's badge and gift.
  INSERT INTO game_quest_days(user_id,day,quests,done,completed_at,unlocks_at)
  SELECT a,dd::date,ARRAY['gift','trade','movers'],ARRAY['gift','trade','movers'],NOW(),NOW()+INTERVAL '1 day'
  FROM generate_series(today-19,today-1,'1 day') dd
  WHERE date_trunc('month',dd)=date_trunc('month',today::timestamp);
  SET LOCAL ROLE authenticated;
  st:=sync_game_layer('America/Toronto',false);
  RESET ROLE;
  IF (SELECT count(*) FROM game_quest_days WHERE user_id=a AND completed_at IS NOT NULL
      AND date_trunc('month',day)=date_trunc('month',today::timestamp))>=20
    AND (NOT EXISTS(SELECT 1 FROM game_quest_badges WHERE user_id=a AND month=date_trunc('month',today::timestamp)::date)
      OR NOT EXISTS(SELECT 1 FROM game_rewards WHERE user_id=a AND key='quest-month:'||to_char(today,'YYYY-MM'))) THEN
    RAISE EXCEPTION 'Monthly quest badge missing'; END IF;

  -- Friend streaks.
  INSERT INTO follows(follower_id,followee_id,created_at) VALUES(a,b,NOW()-INTERVAL '4 days'),(b,a,NOW()-INTERVAL '4 days'),
    (a,c,NOW()),(c,a,NOW());
  PERFORM set_config('request.jwt.claim.sub',b::text,true);
  SET LOCAL ROLE authenticated;
  PERFORM sync_game_layer('America/Toronto',true);
  RESET ROLE;
  INSERT INTO game_visits(user_id,day) VALUES(a,today-1),(b,today-1),(a,today-2),(b,today-2),(a,today-4),(b,today-4),(a,today-5)
  ON CONFLICT DO NOTHING;
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  IF NOT (get_friend_streaks(b)->>'canStart')::boolean THEN RAISE EXCEPTION 'Mutual friends cannot start'; END IF;
  st:=start_friend_streak(b);
  IF (st->'streaks'->0->>'streak')::int<>1 THEN RAISE EXCEPTION 'New pair should start at today: %',st; END IF;
  BEGIN
    PERFORM start_friend_streak(d);
    RAISE EXCEPTION 'Non-friends started a streak' USING ERRCODE='P0002';
  EXCEPTION WHEN raise_exception THEN NULL; END;
  RESET ROLE;
  UPDATE friend_streaks SET started_on=today-10 WHERE user_a=LEAST(a,b);
  IF friend_streak_length(LEAST(a,b),GREATEST(a,b),today-10,today)<>3 THEN RAISE EXCEPTION 'Pair streak not 3'; END IF;
  IF friend_streak_length(LEAST(a,b),GREATEST(a,b),today-10,today+2)<>0 THEN RAISE EXCEPTION 'Broken pair streak alive'; END IF;
  IF friend_streak_length(LEAST(a,b),GREATEST(a,b),today-10,today+1)<>3 THEN RAISE EXCEPTION 'Yesterday’s run should hold'; END IF;

  -- Friend pick from b's Elite+ pull.
  SELECT p.team_id INTO elite FROM gift_pool_teams() p WHERE p.price>=10 LIMIT 1;
  IF elite IS NULL THEN RAISE NOTICE 'No Elite+ team in the pool: pick checks skipped';
  ELSE
    PERFORM gift_insert(b,'qa-elite','daily','QA',1,elite);
    PERFORM set_config('request.jwt.claim.sub',a::text,true);
    SET LOCAL ROLE authenticated;
    st:=sync_game_layer('America/Toronto',false);
    offer:=st->'friend_pick';
    IF offer IS NULL OR offer='null'::jsonb OR jsonb_array_length(offer->'teams')<>5
      OR offer::text LIKE '%'||elite::text||'%' THEN RAISE EXCEPTION 'Pick offer wrong: %',offer; END IF;
    BEGIN
      PERFORM count(*) FROM friend_picks;
      RAISE EXCEPTION 'Pick slots readable' USING ERRCODE='P0002';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    x:=take_friend_pick((offer->>'id')::uuid,2);
    BEGIN
      PERFORM take_friend_pick((offer->>'id')::uuid,1);
      RAISE EXCEPTION 'Picked twice' USING ERRCODE='P0002';
    EXCEPTION WHEN raise_exception THEN NULL; END;
    RESET ROLE;
    SELECT * INTO pick FROM friend_picks WHERE id=(offer->>'id')::uuid;
    IF x->'share'->>'teamId'<>pick.teams[3]::text OR NOT pick.teams @> ARRAY[elite]
      OR NOT EXISTS(SELECT 1 FROM game_rewards WHERE user_id=a AND key='pick:'||pick.id AND kind='pick' AND seen_at IS NOT NULL) THEN
      RAISE EXCEPTION 'Pick granted the wrong slot'; END IF;
  END IF;

  -- Sending: a's opened gifted share to b.
  UPDATE game_rewards SET seen_at=NOW() WHERE user_id=a AND share IS NOT NULL AND seen_at IS NULL;
  IF share_send_block(a,c) NOT LIKE '%3 days%' THEN RAISE EXCEPTION 'New follow can send'; END IF;
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  x:=get_share_send(b);
  IF x->>'reason' IS NOT NULL OR jsonb_array_length(x->'shares')=0 THEN RAISE EXCEPTION 'Cannot send: %',x; END IF;
  sent_team:=(x->'shares'->0->>'teamId')::uuid;
  held:=(SELECT quantity FROM holdings WHERE user_id=a AND team_id=sent_team);
  PERFORM send_gift_share(b,sent_team);
  BEGIN
    PERFORM send_gift_share(b,sent_team);
    RAISE EXCEPTION 'Sent twice in a day' USING ERRCODE='P0002';
  EXCEPTION WHEN raise_exception THEN NULL; END;
  RESET ROLE;
  IF COALESCE((SELECT quantity FROM holdings WHERE user_id=a AND team_id=sent_team),0)<>held-1
    OR NOT EXISTS(SELECT 1 FROM game_rewards WHERE user_id=b AND kind='sent' AND share->>'teamId'=sent_team::text AND claimed_at IS NOT NULL)
    OR NOT EXISTS(SELECT 1 FROM transactions WHERE user_id=a AND type='EXPIRY' AND team_id=sent_team AND amount=0) THEN
    RAISE EXCEPTION 'Send accounting wrong'; END IF;
  IF EXISTS(SELECT 1 FROM gift_sendable_shares(b) s WHERE s.team_id=sent_team AND s.available>
      COALESCE((SELECT sum((share->>'quantity')::int) FROM game_rewards WHERE user_id=b AND kind<>'sent' AND seen_at IS NOT NULL
        AND share->>'teamId'=sent_team::text),0)) THEN RAISE EXCEPTION 'Received share can be sent on'; END IF;
  -- Selling a gifted share and buying it back doesn't make it sendable.
  SELECT s.team_id,s.available INTO team,n FROM gift_sendable_shares(a) s WHERE s.available>0 LIMIT 1;
  IF team IS NOT NULL THEN
    INSERT INTO transactions(user_id,type,team_id,quantity,price_per_share,amount,balance_after,description,status,created_at)
    VALUES(a,'SELL',team,n,1,n,1000,'QA sell','COMPLETED',clock_timestamp());
    IF EXISTS(SELECT 1 FROM gift_sendable_shares(a) s WHERE s.team_id=team AND s.available>0) THEN
      RAISE EXCEPTION 'Sold-and-rebought share is sendable'; END IF;
  END IF;

  -- Unfollowing ends the pair.
  DELETE FROM follows WHERE follower_id=b AND followee_id=a;
  IF EXISTS(SELECT 1 FROM friend_streaks WHERE user_a=LEAST(a,b) AND user_b=GREATEST(a,b)) THEN
    RAISE EXCEPTION 'Unfollow left the pair'; END IF;
  RAISE NOTICE 'verify-game-social: all checks passed';
END;
$$;
ROLLBACK;

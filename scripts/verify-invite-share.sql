-- Hosted regression fixtures for a gifted share on an invite link. Everything
-- rolls back. An exception names the first rule that failed.
--   supabase db query --linked -f scripts/verify-invite-share.sql
BEGIN;
DO $$
DECLARE a UUID:=gen_random_uuid(); old UUID:=gen_random_uuid(); fresh UUID:=gen_random_uuid();
  late UUID:=gen_random_uuid(); poor UUID:=gen_random_uuid();
  team UUID; other UUID; loser UUID; team_sport TEXT; code TEXT; x JSONB; cost NUMERIC; bal NUMERIC;
  g invite_gift_shares%ROWTYPE; n INTEGER;
BEGIN
  -- Privileges: three client calls, everything else internal.
  IF has_function_privilege('anon','public.get_invite_share()','EXECUTE')
    OR has_function_privilege('anon','public.hold_invite_share(uuid)','EXECUTE')
    OR has_function_privilege('anon','public.cancel_invite_share()','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.hold_invite_share(uuid)','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.cancel_invite_share()','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.get_invite_share()','EXECUTE')
    OR has_function_privilege('authenticated','public.invite_share_claim(uuid,uuid,timestamptz)','EXECUTE')
    OR has_function_privilege('authenticated','public.invite_share_settle(uuid,text)','EXECUTE')
    OR has_function_privilege('authenticated','public.invite_share_expire(uuid)','EXECUTE')
    OR has_function_privilege('authenticated','public.invite_share_state(uuid)','EXECUTE')
    OR has_function_privilege('authenticated','public.gift_sendable_shares(uuid)','EXECUTE')
    OR has_table_privilege('authenticated','public.invite_gift_shares','INSERT')
    OR has_table_privilege('authenticated','public.invite_gift_shares','UPDATE')
    OR has_table_privilege('anon','public.invite_gift_shares','SELECT') THEN
    RAISE EXCEPTION 'Privileges are wrong'; END IF;

  -- Two giftable teams, no payout running for their sport.
  SELECT t.id,t.sport INTO team,team_sport FROM teams t JOIN team_prices tp ON tp.team_id=t.id
  WHERE NOT t.is_locked AND tp.current_price>=0.5
    AND NOT EXISTS(SELECT 1 FROM season_payouts s WHERE s.sport=t.sport AND s.status='PENDING')
  ORDER BY tp.current_price DESC LIMIT 1;
  SELECT t.id INTO other FROM teams t JOIN team_prices tp ON tp.team_id=t.id
  WHERE NOT t.is_locked AND tp.current_price>=0.5 AND t.id<>team LIMIT 1;
  SELECT t.id INTO loser FROM teams t JOIN team_prices tp ON tp.team_id=t.id
  WHERE NOT t.is_locked AND tp.current_price>=0.5 AND t.sport::text=team_sport AND t.id<>team LIMIT 1;
  IF team IS NULL OR other IS NULL THEN RAISE EXCEPTION 'No giftable teams to test with'; END IF;

  INSERT INTO auth.users(id,email) VALUES(a,'qa-'||a||'@example.invalid'),(old,'qa-'||old||'@example.invalid');
  UPDATE users SET onboarded_at=NOW() WHERE id IN (a,old);
  UPDATE users SET created_at=NOW()-INTERVAL '1 day' WHERE id=old;
  SELECT referral_code INTO code FROM users WHERE id=a;
  -- An opened 2-share gift (sendable) and a received share (not sendable).
  PERFORM gift_insert(a,'qa-gift','daily','QA',2,team,'{}'::jsonb,true);
  PERFORM gift_insert(a,'qa-sent','sent','QA',1,other,'{"from":"QA"}'::jsonb,true);

  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  x:=get_invite_share();
  IF x->'held'<>'null'::jsonb OR NOT x->'shares' @> jsonb_build_array(jsonb_build_object('teamId',team,'available',2))
    OR x->'shares' @> jsonb_build_array(jsonb_build_object('teamId',other)) THEN
    RAISE EXCEPTION 'Wrong addable shares: %',x; END IF;
  BEGIN
    PERFORM hold_invite_share(other);
    RAISE EXCEPTION 'Received share added to an invite' USING ERRCODE='P0002';
  EXCEPTION WHEN raise_exception THEN NULL; END;

  -- Add: one share leaves holdings as a zero-coin EXPIRY.
  SELECT total_cost INTO cost FROM holdings WHERE user_id=a AND team_id=team;
  x:=hold_invite_share(team);
  IF x->'held'->>'teamId'<>team::text OR x->'shares'<>'[]'::jsonb THEN RAISE EXCEPTION 'Held state wrong: %',x; END IF;
  BEGIN
    PERFORM hold_invite_share(team);
    RAISE EXCEPTION 'Two shares on one invite' USING ERRCODE='P0002';
  EXCEPTION WHEN raise_exception THEN NULL; END;
  RESET ROLE;
  SELECT * INTO g FROM invite_gift_shares WHERE sender_id=a AND status='pending';
  IF (SELECT quantity FROM holdings WHERE user_id=a AND team_id=team)<>1
    OR NOT EXISTS(SELECT 1 FROM transactions WHERE id=g.hold_tx AND type='EXPIRY' AND amount=0 AND quantity=1)
    OR g.expires_at<>g.created_at+INTERVAL '14 days' THEN RAISE EXCEPTION 'Hold accounting wrong'; END IF;
  IF (SELECT available FROM gift_sendable_shares(a) WHERE team_id=team)<>1
    OR (SELECT available FROM gift_trade_up_shares(a) WHERE team_id=team)<>1 THEN
    RAISE EXCEPTION 'Held share still counts as sendable'; END IF;

  -- Take it back: quantity and cost restored, sendable again.
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  x:=cancel_invite_share();
  RESET ROLE;
  IF x->'held'<>'null'::jsonb OR (SELECT quantity FROM holdings WHERE user_id=a AND team_id=team)<>2
    OR abs((SELECT total_cost FROM holdings WHERE user_id=a AND team_id=team)-cost)>0.01
    OR (SELECT status||'/'||reason FROM invite_gift_shares WHERE id=g.id)<>'returned/cancelled'
    OR (SELECT available FROM gift_sendable_shares(a) WHERE team_id=team)<>2 THEN
    RAISE EXCEPTION 'Take back wrong: %',x; END IF;

  -- Expiry on the Invite screen read.
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  PERFORM hold_invite_share(team);
  RESET ROLE;
  UPDATE invite_gift_shares SET created_at=NOW()-INTERVAL '15 days',expires_at=NOW()-INTERVAL '1 day'
  WHERE sender_id=a AND status='pending' RETURNING * INTO g;
  SET LOCAL ROLE authenticated;
  x:=get_invite_share();
  RESET ROLE;
  IF x->'held'<>'null'::jsonb OR (SELECT status||'/'||reason FROM invite_gift_shares WHERE id=g.id)<>'returned/expired'
    OR (SELECT quantity FROM holdings WHERE user_id=a AND team_id=team)<>2 THEN RAISE EXCEPTION 'Read did not expire'; END IF;

  -- Expiry on the game sync.
  SET LOCAL ROLE authenticated;
  PERFORM hold_invite_share(team);
  RESET ROLE;
  UPDATE invite_gift_shares SET created_at=NOW()-INTERVAL '15 days',expires_at=NOW()-INTERVAL '1 day'
  WHERE sender_id=a AND status='pending' RETURNING * INTO g;
  SET LOCAL ROLE authenticated;
  PERFORM sync_game_layer('America/Toronto',false);
  RESET ROLE;
  IF (SELECT status FROM invite_gift_shares WHERE id=g.id)<>'returned' THEN RAISE EXCEPTION 'Sync did not expire'; END IF;

  -- Claim: an account older than the hold gets nothing, a new one gets it once.
  SET LOCAL ROLE authenticated;
  PERFORM hold_invite_share(team);
  RESET ROLE;
  UPDATE invite_gift_shares SET created_at=NOW()-INTERVAL '1 hour' WHERE sender_id=a AND status='pending' RETURNING * INTO g;
  PERFORM set_config('request.jwt.claim.sub',old::text,true);
  SET LOCAL ROLE authenticated;
  x:=redeem_referral_code(code);
  RESET ROLE;
  IF x->'invite_share'<>'null'::jsonb OR (SELECT status FROM invite_gift_shares WHERE id=g.id)<>'pending' THEN
    RAISE EXCEPTION 'Older account took the held share: %',x; END IF;

  INSERT INTO auth.users(id,email) VALUES(fresh,'qa-'||fresh||'@example.invalid'),(late,'qa-'||late||'@example.invalid'),
    (poor,'qa-'||poor||'@example.invalid');
  UPDATE users SET onboarded_at=NOW() WHERE id IN (fresh,late,poor);
  PERFORM set_config('request.jwt.claim.sub',fresh::text,true);
  SET LOCAL ROLE authenticated;
  x:=redeem_referral_code(code);
  SELECT count(*) INTO n FROM invite_gift_shares;
  RESET ROLE;
  IF x->'invite_share'->>'teamId'<>team::text OR NOT (x->>'gift')::boolean THEN RAISE EXCEPTION 'New account claim wrong: %',x; END IF;
  IF n<>0 THEN RAISE EXCEPTION 'Recipient can read the sender''s rows'; END IF;
  SELECT * INTO g FROM invite_gift_shares WHERE id=g.id;
  IF g.status<>'claimed' OR g.recipient_id<>fresh
    OR NOT EXISTS(SELECT 1 FROM game_rewards r JOIN transactions t ON t.id=r.transaction_id
      WHERE r.id=g.reward_id AND r.user_id=fresh AND r.kind='sent' AND r.key='invite-share:'||g.id
        AND r.claimed_at IS NOT NULL AND r.share->>'teamId'=team::text AND t.type='BONUS' AND t.amount=0)
    OR NOT EXISTS(SELECT 1 FROM game_rewards WHERE user_id=fresh AND key='referral:'||fresh) THEN
    RAISE EXCEPTION 'Claimed gift wrong'; END IF;
  IF (SELECT available FROM gift_sendable_shares(a) WHERE team_id=team)<>1 THEN
    RAISE EXCEPTION 'Given-away share counts as sendable'; END IF;
  PERFORM set_config('request.jwt.claim.sub',late::text,true);
  SET LOCAL ROLE authenticated;
  x:=redeem_referral_code(code);
  RESET ROLE;
  IF x->'invite_share'<>'null'::jsonb THEN RAISE EXCEPTION 'Share claimed twice'; END IF;

  -- A team under 0.50 at claim time goes back to the sender.
  PERFORM gift_insert(a,'qa-gift-2','daily','QA',1,team,'{}'::jsonb,true);
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  PERFORM hold_invite_share(team);
  RESET ROLE;
  UPDATE invite_gift_shares SET created_at=NOW()-INTERVAL '1 hour' WHERE sender_id=a AND status='pending' RETURNING * INTO g;
  UPDATE team_prices SET current_price=0.3 WHERE team_id=team;
  PERFORM set_config('request.jwt.claim.sub',poor::text,true);
  SET LOCAL ROLE authenticated;
  x:=redeem_referral_code(code);
  RESET ROLE;
  IF x->'invite_share'<>'null'::jsonb OR (SELECT status||'/'||reason FROM invite_gift_shares WHERE id=g.id)<>'returned/unavailable' THEN
    RAISE EXCEPTION 'Low-priced share was granted: %',x; END IF;
  UPDATE team_prices SET current_price=(SELECT price FROM invite_gift_shares WHERE id=g.id) WHERE team_id=team;

  -- A payout during the hold: the champion pays the sender, never comes back.
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  PERFORM hold_invite_share(team);
  RESET ROLE;
  UPDATE invite_gift_shares SET created_at=NOW()-INTERVAL '1 hour' WHERE sender_id=a AND status='pending' RETURNING * INTO g;
  SELECT balance INTO bal FROM users WHERE id=a;
  INSERT INTO season_payouts(sport,season_year,champion_team_id,payout_per_share,status,started_at,completed_at)
  VALUES(team_sport::sport,1900,team,100,'COMPLETED',NOW(),NOW());
  n:=(SELECT quantity FROM holdings WHERE user_id=a AND team_id=team);
  SET LOCAL ROLE authenticated;
  x:=get_invite_share();
  RESET ROLE;
  IF x->'held'<>'null'::jsonb OR (SELECT status||'/'||reason FROM invite_gift_shares WHERE id=g.id)<>'retired/season'
    OR (SELECT balance FROM users WHERE id=a)<>bal+100
    OR (SELECT quantity FROM holdings WHERE user_id=a AND team_id=team)<>n
    OR NOT EXISTS(SELECT 1 FROM transactions WHERE user_id=a AND type='CHAMPIONSHIP' AND amount=100 AND team_id=team
      AND season_payout_id IS NULL) THEN RAISE EXCEPTION 'Champion hold not paid'; END IF;

  -- Any other team of that sport is retired for nothing.
  IF loser IS NULL THEN RAISE NOTICE 'No second team in the sport: retire check skipped';
  ELSE
    PERFORM gift_insert(a,'qa-gift-3','daily','QA',1,loser,'{}'::jsonb,true);
    PERFORM set_config('request.jwt.claim.sub',a::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM hold_invite_share(loser);
    RESET ROLE;
    UPDATE invite_gift_shares SET created_at=NOW()-INTERVAL '1 hour' WHERE sender_id=a AND status='pending' RETURNING * INTO g;
    SELECT balance INTO bal FROM users WHERE id=a;
    SET LOCAL ROLE authenticated;
    PERFORM sync_game_layer('America/Toronto',false);
    RESET ROLE;
    IF (SELECT status FROM invite_gift_shares WHERE id=g.id)<>'retired' OR (SELECT balance FROM users WHERE id=a)<>bal
      OR EXISTS(SELECT 1 FROM holdings WHERE user_id=a AND team_id=loser) THEN RAISE EXCEPTION 'Losing hold not retired'; END IF;
  END IF;

  -- The sender reads only their own rows.
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM invite_gift_shares;
  RESET ROLE;
  IF n<>(SELECT count(*) FROM invite_gift_shares WHERE sender_id=a) THEN RAISE EXCEPTION 'Sender row visibility wrong'; END IF;
  RAISE NOTICE 'verify-invite-share: all checks passed';
END;
$$;
ROLLBACK;

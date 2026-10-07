-- Hosted game regression fixtures. All state, trades and rewards roll back.
BEGIN;
DO $$
DECLARE a UUID:=gen_random_uuid(); b UUID:=gen_random_uuid();
  state JSONB; today DATE; week DATE; team UUID; price NUMERIC; balance_now NUMERIC; ids UUID[]; sport_team RECORD; bought INTEGER:=0; d DATE; visit_count INTEGER; first_earned NUMERIC; daily_coins NUMERIC; trade_extra INTEGER; gift game_rewards%ROWTYPE;
BEGIN
  INSERT INTO auth.users(id,email) VALUES(a,'game-'||a||'@example.invalid'),(b,'game-'||b||'@example.invalid');
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  state:=sync_game_layer('America/Los_Angeles',true);
  today:=(NOW() AT TIME ZONE 'America/Los_Angeles')::date;
  week:=date_trunc('week',NOW() AT TIME ZONE 'America/Los_Angeles')::date;
  first_earned:=(state->>'earned')::numeric;
  IF state->>'day'<>today::text OR (state->>'streak')::integer<>1 OR first_earned NOT BETWEEN 3 AND 7 THEN
    RAISE EXCEPTION 'First local visit/reward incorrect'; END IF;
  state:=sync_game_layer('Pacific/Kiritimati',true);
  IF state->>'timezone'<>'America/Los_Angeles' OR (state->>'earned')::numeric<>first_earned THEN
    RAISE EXCEPTION 'Timezone switching paid twice'; END IF;
  BEGIN
    INSERT INTO game_visits(user_id,day) VALUES(a,today+1);
    RAISE EXCEPTION 'Client forged visit' USING ERRCODE='P0002';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  IF has_function_privilege('authenticated','public.award_game_reward(uuid,text,text,text,integer,text)','EXECUTE') THEN
    RAISE EXCEPTION 'Client can mint rewards'; END IF;
  RESET ROLE;
  SELECT * INTO gift FROM game_rewards WHERE user_id=a AND key='daily:'||today;
  daily_coins:=gift.amount;
  IF gift.share IS NOT NULL THEN
    IF gift.amount<>0 OR gift.share_value NOT BETWEEN 3 AND 7 OR gift.share->>'quantity'<>'1'
      OR NOT EXISTS(SELECT 1 FROM holdings WHERE user_id=a AND team_id=(gift.share->>'teamId')::uuid
        AND quantity=1 AND total_cost=gift.share_value AND average_cost=gift.share_value)
      OR NOT EXISTS(SELECT 1 FROM transactions WHERE id=gift.transaction_id AND type='BONUS'
        AND amount=0 AND quantity=1 AND price_per_share=gift.share_value AND balance_after=1000)
      OR EXISTS(SELECT 1 FROM game_earned_badges WHERE user_id=a AND badge_key='first-trade')
      OR (SELECT has_completed_first_trade FROM users WHERE id=a) THEN
      RAISE EXCEPTION 'Free share accounting/first-trade isolation failed'; END IF;
  ELSIF gift.amount<>5 OR first_earned<>5 THEN RAISE EXCEPTION 'Daily fallback is wrong'; END IF;
  IF has_function_privilege('authenticated','public.award_daily_share(uuid,date)','EXECUTE') THEN
    RAISE EXCEPTION 'Client can mint shares'; END IF;
  IF (SELECT balance FROM users WHERE id=a)<>1000+daily_coins OR (SELECT count(*) FROM transactions WHERE user_id=a AND type='BONUS')<>1 THEN
    RAISE EXCEPTION 'Daily accounting is wrong'; END IF;
  SELECT tp.team_id,tp.current_price INTO team,price FROM team_prices tp JOIN teams t ON t.id=tp.team_id
    WHERE NOT t.is_locked AND tp.current_price BETWEEN 0.50 AND 10 AND EXISTS(SELECT 1 FROM sport_settings WHERE sport=t.sport AND is_active) LIMIT 1;
  IF team IS NULL THEN RAISE EXCEPTION 'No tradeable fixture team'; END IF;
  SET LOCAL ROLE authenticated;
  PERFORM execute_buy(team,1);
  state:=sync_game_layer('America/Los_Angeles',false);
  trade_extra:=CASE WHEN (SELECT count(DISTINCT sport) FROM holdings WHERE user_id=a)>=2 THEN 25 ELSE 0 END;
  IF (state->>'earned')::numeric<>first_earned+75+trade_extra THEN RAISE EXCEPTION 'First trade challenge/badge not paid: %',state; END IF;
  PERFORM execute_buy(team,1);
  state:=sync_game_layer('America/Los_Angeles',false);
  RESET ROLE;
  SELECT balance INTO balance_now FROM users WHERE id=a;
  IF balance_now<>1075+daily_coins+trade_extra-price*2 OR (SELECT count(*) FROM transactions WHERE user_id=a AND type='BONUS')<>3+trade_extra/25 THEN
    RAISE EXCEPTION 'Trade reward repeated or balance overwritten'; END IF;
  -- Completing an old week remains claimable even after rollover.
  INSERT INTO game_progress(user_id,week,challenge_key,progress,completed_at) VALUES(a,week-7,'three-days',3,NOW()-INTERVAL '1 day');
  -- Simulate a previously recorded six-day streak, then an actual new day.
  DELETE FROM game_visits WHERE user_id=a AND day=today;
  UPDATE game_rewards SET key='daily:fixture-prior-day' WHERE user_id=a AND key='daily:'||today;
  UPDATE game_states SET last_open_date=today-1,streak=6,best_streak=6 WHERE user_id=a;
  SET LOCAL ROLE authenticated;
  state:=sync_game_layer('America/Los_Angeles',true);
  IF (state->>'streak')::integer<>7 OR NOT EXISTS(SELECT 1 FROM game_earned_badges WHERE user_id=a AND badge_key='streak-7') THEN
    RAISE EXCEPTION 'Seven-day badge missing'; END IF;
  RESET ROLE;
  IF NOT EXISTS(SELECT 1 FROM game_rewards WHERE user_id=a AND key='challenge:'||(week-7)||':three-days' AND amount=25) THEN
    RAISE EXCEPTION 'Old completed challenge lost'; END IF;
  IF EXISTS(SELECT 1 FROM game_rewards WHERE user_id=a AND amount>0 AND transaction_id IS NULL) THEN
    RAISE EXCEPTION 'Reward lacks ledger entry'; END IF;
  SELECT array_agg(id) INTO ids FROM game_rewards WHERE user_id=a;
  PERFORM set_config('request.jwt.claim.sub',b::text,true);
  SET LOCAL ROLE authenticated;
  PERFORM ack_game_events(ids);
  IF EXISTS(SELECT 1 FROM game_states WHERE user_id=a) THEN RAISE EXCEPTION 'Other calendar exposed'; END IF;
  RESET ROLE;
  IF EXISTS(SELECT 1 FROM game_rewards WHERE user_id=a AND seen_at IS NOT NULL) THEN RAISE EXCEPTION 'Other player acknowledged rewards'; END IF;
  -- A second player builds a real portfolio across all sports.
  PERFORM set_config('request.jwt.claim.sub',b::text,true);
  SET LOCAL ROLE authenticated;
  PERFORM sync_game_layer('UTC',false);
  FOR sport_team IN SELECT DISTINCT ON(t.sport) t.id FROM teams t JOIN team_prices tp ON tp.team_id=t.id
    WHERE NOT t.is_locked AND tp.current_price BETWEEN 0.50 AND 10
    AND EXISTS(SELECT 1 FROM sport_settings WHERE sport=t.sport AND is_active) ORDER BY t.sport,tp.current_price
  LOOP
    PERFORM execute_buy(sport_team.id,1); bought:=bought+1;
  END LOOP;
  IF bought<>4 THEN RAISE EXCEPTION 'Need four active sports for fixture'; END IF;
  state:=sync_game_layer('UTC',false);
  IF (state->>'earned')::integer<>150 THEN RAISE EXCEPTION 'Sport challenge or four-sports badge wrong: %',state; END IF;
  RESET ROLE;
  UPDATE holdings SET first_purchased_at=NOW()-INTERVAL '8 days' WHERE user_id=b;
  SET LOCAL ROLE authenticated;
  state:=sync_game_layer('UTC',false);
  IF (state->>'earned')::integer<>200 THEN RAISE EXCEPTION 'Diamond hands badge not paid'; END IF;
  RESET ROLE;
  INSERT INTO transactions(user_id,type,team_id,quantity,price_per_share,amount,balance_after,status)
    VALUES(b,'CHAMPIONSHIP',team,1,100,100,1000,'COMPLETED');
  SET LOCAL ROLE authenticated;
  state:=sync_game_layer('UTC',false);
  IF (state->>'earned')::integer<>250 OR NOT EXISTS(SELECT 1 FROM game_rewards WHERE user_id=b AND kind='season') THEN
    RAISE EXCEPTION 'Season badge or celebration missing'; END IF;
  state:=sync_game_layer('UTC',false);
  IF (state->>'earned')::integer<>250 THEN RAISE EXCEPTION 'Badge replay paid twice'; END IF;
  RESET ROLE;
  FOR d IN SELECT generate_series(date_trunc('week',NOW() AT TIME ZONE 'UTC')::date,
    LEAST((NOW() AT TIME ZONE 'UTC')::date,date_trunc('week',NOW() AT TIME ZONE 'UTC')::date+2),'1 day'::interval)::date LOOP
    INSERT INTO game_visits(user_id,day) VALUES(b,d) ON CONFLICT DO NOTHING;
  END LOOP;
  SELECT count(*) INTO visit_count FROM game_visits WHERE user_id=b;
  SET LOCAL ROLE authenticated;
  state:=sync_game_layer('UTC',false);
  IF (state->>'day_seconds_remaining')::numeric<=0 OR (state->>'day_seconds_remaining')::numeric>90000 THEN
    RAISE EXCEPTION 'Server reset countdown invalid'; END IF;
  IF visit_count=3 AND (state->>'earned')::integer<>275 THEN RAISE EXCEPTION 'Three-day challenge missing'; END IF;
  IF visit_count<3 AND (state->>'earned')::integer<>250 THEN RAISE EXCEPTION 'Three-day challenge paid too soon'; END IF;
  RESET ROLE;
  -- A missed calendar day resets current streak without losing personal best.
  UPDATE game_states SET last_open_date=today-2 WHERE user_id=a;
  DELETE FROM game_visits WHERE user_id=a AND day=today;
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  state:=sync_game_layer('America/Los_Angeles',true);
  IF (state->>'streak')::integer<>1 OR (state->>'best_streak')::integer<>7 THEN RAISE EXCEPTION 'Missed-day streak reset wrong'; END IF;
  PERFORM ack_game_events(ids);
  PERFORM ack_game_events(ids);
  RESET ROLE;
  IF EXISTS(SELECT 1 FROM game_rewards WHERE user_id=a AND id=ANY(ids) AND seen_at IS NULL) THEN RAISE EXCEPTION 'Acknowledgment not persisted'; END IF;
  IF (SELECT count(*) FROM transactions WHERE user_id=a AND type='BONUS')<>(SELECT count(*) FROM game_rewards WHERE user_id=a AND (amount>0 OR share IS NOT NULL)) THEN
    RAISE EXCEPTION 'BONUS ledger not exactly one per reward'; END IF;
END;
$$;
ROLLBACK;
SELECT 'Game layer checks passed; all fixtures rolled back.' AS result;

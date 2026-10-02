-- Hosted regression checks. All fixtures and changes are rolled back.
BEGIN;
DO $$
DECLARE
  a UUID := gen_random_uuid();
  b UUID := gen_random_uuid();
  c UUID := gen_random_uuid();
  expired UUID := gen_random_uuid();
  t UUID;
  code TEXT;
  result JSONB;
  before_a NUMERIC;
  before_b NUMERIC;
  price NUMERIC;
  board_gain NUMERIC;
  send_number INTEGER;
BEGIN
  INSERT INTO auth.users(id, email) VALUES
    (a, 'social-a-' || a || '@example.invalid'),
    (b, 'social-b-' || b || '@example.invalid'),
    (c, 'social-c-' || c || '@example.invalid'),
    (expired, 'social-expired-' || expired || '@example.invalid');
  SELECT referral_code INTO code FROM users WHERE id = a;
  IF length(code) <> 6 THEN RAISE EXCEPTION 'Invalid generated code'; END IF;
  PERFORM set_config('request.jwt.claim.sub', b::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM redeem_referral_code('!!!!!!');
    RAISE EXCEPTION 'Invalid code accepted' USING ERRCODE = 'P0002';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL;
  END;
  BEGIN
    PERFORM redeem_referral_code((get_my_referral()->>'code'));
    RAISE EXCEPTION 'Self invite accepted' USING ERRCODE = 'P0002';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL;
  END;
  result := redeem_referral_code(code);
  IF result->>'status' <> 'PENDING' THEN RAISE EXCEPTION 'Invite not pending'; END IF;
  IF (SELECT bonus FROM referrals WHERE referred_id = b) <> 100 THEN
    RAISE EXCEPTION 'Referral reward is not 100 SC';
  END IF;
  IF (SELECT count(*) FROM follows WHERE follower_id IN (a, b) AND followee_id IN (a, b)) <> 2 THEN
    RAISE EXCEPTION 'Invite auto-follow failed';
  END IF;
  DELETE FROM follows WHERE follower_id = b AND followee_id = a;
  INSERT INTO follows(follower_id, followee_id) VALUES (b, a);
  BEGIN
    INSERT INTO follows(follower_id, followee_id) VALUES (a, b);
    RAISE EXCEPTION 'Can follow as another player' USING ERRCODE = 'P0002';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM redeem_referral_code(code);
    RAISE EXCEPTION 'Duplicate referral was accepted' USING ERRCODE = 'P0002';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL;
  END;
  SELECT tp.team_id, tp.current_price INTO t, price
    FROM team_prices tp JOIN teams x ON x.id = tp.team_id
    WHERE NOT x.is_locked AND tp.current_price BETWEEN 0.01 AND 100
      AND EXISTS (SELECT 1 FROM sport_settings s WHERE s.sport = x.sport AND s.is_active)
    LIMIT 1;
  IF t IS NULL THEN RAISE EXCEPTION 'No tradeable test team'; END IF;
  RESET ROLE;
  SELECT balance INTO before_a FROM users WHERE id = a;
  SELECT balance INTO before_b FROM users WHERE id = b;
  SET LOCAL ROLE authenticated;
  result := execute_buy(t, 1);
  RESET ROLE;
  IF (SELECT balance FROM users WHERE id = a) <> before_a + 100 THEN
    RAISE EXCEPTION 'Referrer did not receive 100 SC';
  END IF;
  IF (SELECT balance FROM users WHERE id = b) <> before_b - price + 100 THEN
    RAISE EXCEPTION 'Invited player did not receive 100 SC';
  END IF;
  SET LOCAL ROLE authenticated;
  PERFORM execute_buy(t, 1);
  RESET ROLE;
  IF (SELECT balance FROM users WHERE id = a) <> before_a + 100 THEN
    RAISE EXCEPTION 'Repeat trade paid twice';
  END IF;
  IF (SELECT count(*) FROM transactions WHERE user_id IN (a,b) AND type = 'BONUS') <> 2
    OR (SELECT balance FROM users WHERE id = b) <> before_b - price * 2 + 100 THEN
    RAISE EXCEPTION 'Referral ledger or repeat recipient reward is wrong';
  END IF;
  SET LOCAL ROLE authenticated;
  IF (get_my_referral()->>'can_redeem')::boolean
    OR (SELECT count(*) FROM get_follow_list(a, 'following') WHERE user_id=b) <> 1 THEN
    RAISE EXCEPTION 'Completed referral eligibility or following list is wrong';
  END IF;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', a::text, true);
  SET LOCAL ROLE authenticated;
  result := get_player_profile(b);
  IF NOT (result ? 'cash' AND (result->'holdings'->0) ? 'quantity'
    AND (result->'holdings'->0) ? 'value' AND (result->'holdings'->0) ? 'average_cost'
    AND (result->'holdings'->0) ? 'total_cost' AND (result->'recent_trades'->0) ? 'amount'
    AND (result->'recent_trades'->0) ? 'price' AND (result->'recent_trades'->0) ? 'quantity') THEN
    RAISE EXCEPTION 'Public game profile is missing position or trade amounts';
  END IF;
  RESET ROLE;
  IF (result->>'cash')::numeric <> (SELECT balance FROM users WHERE id = b)
    OR (result->'holdings'->0->>'quantity')::numeric <> 2
    OR (result->'holdings'->0->>'value')::numeric <> price * 2 THEN
    RAISE EXCEPTION 'Public game profile amounts are inaccurate';
  END IF;
  PERFORM set_config('request.jwt.claim.sub', b::text, true);
  UPDATE holdings SET total_cost = quantity * price / 2 WHERE user_id = b AND team_id = t;
  SET LOCAL ROLE authenticated;
  result := execute_sell(t, 1);
  RESET ROLE;
  IF (result->>'realized_gain')::numeric <> price - round(price / 2, 2) THEN
    RAISE EXCEPTION 'Executed gain is wrong';
  END IF;
  -- Entering a code after the first buy (within 14 days) pays once immediately.
  PERFORM set_config('request.jwt.claim.sub', c::text, true);
  SET LOCAL ROLE authenticated;
  PERFORM execute_buy(t, 1);
  result := redeem_referral_code(code);
  RESET ROLE;
  IF result->>'status' <> 'COMPLETED'
    OR (SELECT balance FROM users WHERE id=c) <> 1100-price
    OR (SELECT count(*) FROM transactions WHERE user_id=c AND type='BONUS') <> 1 THEN
    RAISE EXCEPTION 'Post-buy invite did not complete exactly once';
  END IF;
  UPDATE users SET created_at=NOW()-INTERVAL '15 days' WHERE id=expired;
  PERFORM set_config('request.jwt.claim.sub', expired::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM redeem_referral_code(code);
    RAISE EXCEPTION 'Expired eligibility accepted' USING ERRCODE='P0002';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL;
  END;
  RESET ROLE;
  -- Restore referrer total for the independent period-baseline assertion below.
  UPDATE users SET balance=1100 WHERE id=a;
  -- The last close before the period must win over a later snapshot.
  INSERT INTO portfolio_history(user_id, total_value, cash_balance, holdings_value,
    unrealized_gain_loss, unrealized_gain_loss_percent, snapshot_at)
  VALUES
    (a, 1000, 1000, 0, 0, 0, date_trunc('day', NOW() AT TIME ZONE 'America/New_York') AT TIME ZONE 'America/New_York' - interval '1 second'),
    (a, 1050, 1050, 0, 50, 5, NOW());
  SELECT gain_pct INTO board_gain FROM get_leaderboard(200, 'day', 'everyone') WHERE user_id = a;
  IF board_gain <> 10 THEN RAISE EXCEPTION 'Period baseline wrong: %', board_gain; END IF;
  PERFORM reserve_invite_email(a, 'rate-limit-' || a || '@example.invalid');
  BEGIN
    PERFORM reserve_invite_email(a, 'rate-limit-' || a || '@example.invalid');
    RAISE EXCEPTION 'Duplicate email allowed' USING ERRCODE = 'P0002';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL;
  END;
  FOR send_number IN 2..10 LOOP
    PERFORM reserve_invite_email(a, 'limit-' || send_number || '-' || a || '@example.invalid');
  END LOOP;
  BEGIN
    PERFORM reserve_invite_email(a, 'limit-eleven-' || a || '@example.invalid');
    RAISE EXCEPTION 'Daily email limit exceeded' USING ERRCODE='P0002';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL;
  END;
  IF has_function_privilege('authenticated', 'public.reserve_invite_email(uuid,text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.complete_referral(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Internal operation exposed to client';
  END IF;
END;
$$;
ROLLBACK;
SELECT 'Social regression checks passed; all fixtures rolled back.' AS result;

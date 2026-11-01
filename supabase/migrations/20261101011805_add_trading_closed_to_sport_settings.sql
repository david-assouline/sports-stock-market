-- Close a sport's trading from the final until its season payout.
--
-- A late payout paid shares bought after the title: a buy merges into the
-- existing holding row without moving first_purchased_at, and settlement
-- pays the row's whole quantity. Books also pull the futures market after a
-- final, so prices freeze and the champion could be bought at its old price
-- and paid 100 once the game locks expire. The fix is to stop trading
-- instead of reconstructing who held what: while trading_closed_at is set,
-- buys, sells and every path that hands out a share in that sport are
-- refused. The update-prices cron sets it once no book has listed the
-- market for two runs, a payout sets it before settling and clears it when
-- the payout completes, and /admin can set or clear it by hand.

ALTER TABLE public.sport_settings
  ADD COLUMN IF NOT EXISTS trading_closed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS trading_closed_reason TEXT;

CREATE OR REPLACE FUNCTION public.execute_buy(p_team_id uuid, p_quantity integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_team teams%ROWTYPE;
  v_price NUMERIC;
  v_active BOOLEAN;
  v_balance NUMERIC;
  v_cost NUMERIC;
  v_new_balance NUMERIC;
  v_holding holdings%ROWTYPE;
  v_txn_id UUID;
  v_is_first_trade BOOLEAN;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to trade' USING ERRCODE = 'P0001', DETAIL = 'NOT_AUTHENTICATED';
  END IF;

  IF p_quantity IS NULL OR p_quantity < 1 OR p_quantity > 500 THEN
    RAISE EXCEPTION 'Quantity must be between 1 and 500 shares' USING ERRCODE = 'P0001', DETAIL = 'INVALID_QUANTITY';
  END IF;

  SELECT * INTO v_team FROM teams WHERE id = p_team_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Team not found' USING ERRCODE = 'P0001', DETAIL = 'TEAM_NOT_FOUND';
  END IF;

  IF v_team.is_locked THEN
    RAISE EXCEPTION 'Trading is locked for this team. %', COALESCE(v_team.lock_reason, 'Game in progress or upcoming.')
      USING ERRCODE = 'P0001', DETAIL = 'TEAM_LOCKED';
  END IF;

  -- Closed from the final until the payout: prices are frozen, so a buy or a
  -- sell would trade against a result that's already known.
  IF EXISTS(SELECT 1 FROM sport_settings WHERE sport = v_team.sport AND trading_closed_at IS NOT NULL) THEN
    RAISE EXCEPTION '% trading is closed while the season is settled.',
      CASE v_team.sport::text WHEN 'NFL' THEN 'Football' WHEN 'NBA' THEN 'Basketball'
        WHEN 'NHL' THEN 'Hockey' WHEN 'MLB' THEN 'Baseball' ELSE 'This sport''s' END
      USING ERRCODE = 'P0001', DETAIL = 'SPORT_SETTLING';
  END IF;

  -- Buys into an off-season sport are blocked: prices stop refreshing, so
  -- they would be stale. Sells stay open between seasons, but not while a
  -- season is being settled (above).
  SELECT is_active INTO v_active FROM sport_settings WHERE sport = v_team.sport;
  IF NOT COALESCE(v_active, false) THEN
    RAISE EXCEPTION '% is between seasons. Trading reopens when the new season is priced.',
      CASE v_team.sport::text WHEN 'NFL' THEN 'Football' WHEN 'NBA' THEN 'Basketball'
        WHEN 'NHL' THEN 'Hockey' WHEN 'MLB' THEN 'Baseball' ELSE 'This sport' END
      USING ERRCODE = 'P0001', DETAIL = 'SPORT_INACTIVE';
  END IF;

  SELECT current_price INTO v_price FROM team_prices WHERE team_id = p_team_id;
  IF v_price IS NULL THEN
    RAISE EXCEPTION 'Team pricing data not found' USING ERRCODE = 'P0001', DETAIL = 'PRICE_NOT_FOUND';
  END IF;

  -- Teams priced under 0.50 SC are long shots near elimination: they can be
  -- sold but not bought (owner rule, 2026-10-04). Keep in step with
  -- MIN_BUY_PRICE in packages/brand/src/coins.ts.
  IF v_price < 0.50 THEN
    RAISE EXCEPTION 'This team is priced under 0.50, so it can only be sold right now.'
      USING ERRCODE = 'P0001', DETAIL = 'PRICE_BELOW_MINIMUM';
  END IF;

  -- Lock the user's row so concurrent trades can't both spend the same balance.
  SELECT balance, NOT has_completed_first_trade INTO v_balance, v_is_first_trade
  FROM users WHERE id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0001', DETAIL = 'USER_NOT_FOUND';
  END IF;

  v_cost := round(v_price * p_quantity, 2);
  IF v_balance < v_cost THEN
    RAISE EXCEPTION 'Not enough Sporty Coins for % shares.', p_quantity
      USING ERRCODE = 'P0001', DETAIL = 'INSUFFICIENT_BALANCE';
  END IF;

  INSERT INTO holdings (user_id, team_id, sport, quantity, average_cost, total_cost)
  VALUES (v_user_id, p_team_id, v_team.sport, p_quantity, v_price, v_cost)
  ON CONFLICT (user_id, team_id) DO UPDATE SET
    quantity = holdings.quantity + EXCLUDED.quantity,
    total_cost = holdings.total_cost + EXCLUDED.total_cost,
    average_cost = round((holdings.total_cost + EXCLUDED.total_cost) / (holdings.quantity + EXCLUDED.quantity), 2),
    last_updated_at = NOW()
  RETURNING * INTO v_holding;

  v_new_balance := v_balance - v_cost;
  UPDATE users SET balance = v_new_balance, last_trade_at = NOW(),
    has_completed_first_trade = true WHERE id = v_user_id;

  INSERT INTO transactions (user_id, type, team_id, quantity, price_per_share, amount, balance_after, fee, description, status)
  VALUES (
    v_user_id, 'BUY', p_team_id, p_quantity, v_price, -v_cost, v_new_balance, 0,
    format('Bought %s shares of %s at %s', p_quantity, v_team.full_name, format_sc(v_price)),
    'COMPLETED'
  )
  RETURNING id INTO v_txn_id;

  RETURN jsonb_build_object(
    'transaction_id', v_txn_id,
    'is_first_trade', v_is_first_trade,
    'price', v_price,
    'quantity', p_quantity,
    'amount', -v_cost,
    'balance_after', v_new_balance,
    'holding_quantity', v_holding.quantity,
    'holding_average_cost', v_holding.average_cost,
    'holding_total_cost', v_holding.total_cost
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.execute_sell(p_team_id uuid, p_quantity integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_team teams%ROWTYPE;
  v_price NUMERIC;
  v_balance NUMERIC;
  v_revenue NUMERIC;
  v_new_balance NUMERIC;
  v_holding holdings%ROWTYPE;
  v_remaining INTEGER;
  v_txn_id UUID;
  v_is_first_trade BOOLEAN;
  v_cost_basis NUMERIC;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to trade' USING ERRCODE = 'P0001', DETAIL = 'NOT_AUTHENTICATED';
  END IF;

  IF p_quantity IS NULL OR p_quantity < 1 OR p_quantity > 500 THEN
    RAISE EXCEPTION 'Quantity must be between 1 and 500 shares' USING ERRCODE = 'P0001', DETAIL = 'INVALID_QUANTITY';
  END IF;

  SELECT * INTO v_team FROM teams WHERE id = p_team_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Team not found' USING ERRCODE = 'P0001', DETAIL = 'TEAM_NOT_FOUND';
  END IF;

  IF v_team.is_locked THEN
    RAISE EXCEPTION 'Trading is locked for this team. %', COALESCE(v_team.lock_reason, 'Game in progress or upcoming.')
      USING ERRCODE = 'P0001', DETAIL = 'TEAM_LOCKED';
  END IF;

  -- Closed from the final until the payout: prices are frozen, so a buy or a
  -- sell would trade against a result that's already known.
  IF EXISTS(SELECT 1 FROM sport_settings WHERE sport = v_team.sport AND trading_closed_at IS NOT NULL) THEN
    RAISE EXCEPTION '% trading is closed while the season is settled.',
      CASE v_team.sport::text WHEN 'NFL' THEN 'Football' WHEN 'NBA' THEN 'Basketball'
        WHEN 'NHL' THEN 'Hockey' WHEN 'MLB' THEN 'Baseball' ELSE 'This sport''s' END
      USING ERRCODE = 'P0001', DETAIL = 'SPORT_SETTLING';
  END IF;

  SELECT current_price INTO v_price FROM team_prices WHERE team_id = p_team_id;
  IF v_price IS NULL THEN
    RAISE EXCEPTION 'Team pricing data not found' USING ERRCODE = 'P0001', DETAIL = 'PRICE_NOT_FOUND';
  END IF;

  SELECT balance, NOT has_completed_first_trade INTO v_balance, v_is_first_trade
  FROM users WHERE id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0001', DETAIL = 'USER_NOT_FOUND';
  END IF;

  SELECT * INTO v_holding FROM holdings WHERE user_id = v_user_id AND team_id = p_team_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'You don''t own any shares of this team' USING ERRCODE = 'P0001', DETAIL = 'NO_HOLDING';
  END IF;

  IF v_holding.quantity < p_quantity THEN
    RAISE EXCEPTION 'You only own % shares but tried to sell %', v_holding.quantity, p_quantity
      USING ERRCODE = 'P0001', DETAIL = 'INSUFFICIENT_SHARES';
  END IF;

  v_cost_basis := round(v_holding.total_cost * p_quantity / v_holding.quantity, 2);
  v_remaining := v_holding.quantity - p_quantity;
  IF v_remaining = 0 THEN
    DELETE FROM holdings WHERE id = v_holding.id;
  ELSE
    UPDATE holdings SET
      quantity = v_remaining,
      total_cost = v_holding.total_cost - v_cost_basis,
      last_updated_at = NOW()
    WHERE id = v_holding.id
    RETURNING * INTO v_holding;
  END IF;

  v_revenue := round(v_price * p_quantity, 2);
  v_new_balance := v_balance + v_revenue;
  UPDATE users SET balance = v_new_balance, last_trade_at = NOW(),
    has_completed_first_trade = true WHERE id = v_user_id;

  INSERT INTO transactions (user_id, type, team_id, quantity, price_per_share, amount, balance_after, fee, description, status, cost_basis, realized_pnl)
  VALUES (
    v_user_id, 'SELL', p_team_id, p_quantity, v_price, v_revenue, v_new_balance, 0,
    format('Sold %s shares of %s at %s', p_quantity, v_team.full_name, format_sc(v_price)),
    'COMPLETED', v_cost_basis, v_revenue - v_cost_basis
  )
  RETURNING id INTO v_txn_id;

  RETURN jsonb_build_object(
    'transaction_id', v_txn_id,
    'is_first_trade', v_is_first_trade,
    'price', v_price,
    'quantity', p_quantity,
    'amount', v_revenue,
    'realized_gain', v_revenue - v_cost_basis,
    'realized_gain_pct', CASE WHEN v_cost_basis > 0 THEN round((v_revenue - v_cost_basis) / v_cost_basis * 100, 2) ELSE 0 END,
    'balance_after', v_new_balance,
    'holding_quantity', v_remaining,
    'holding_average_cost', CASE WHEN v_remaining > 0 THEN v_holding.average_cost END,
    'holding_total_cost', CASE WHEN v_remaining > 0 THEN v_holding.total_cost END
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.gift_pool_teams()
 RETURNS TABLE(team_id uuid, sport sport, price numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT t.id,t.sport,tp.current_price FROM teams t JOIN team_prices tp ON tp.team_id=t.id
    JOIN sport_settings ss ON ss.sport=t.sport AND ss.is_active AND ss.trading_closed_at IS NULL
  WHERE NOT t.is_locked AND tp.current_price>=0.5
    AND NOT EXISTS(SELECT 1 FROM season_payouts sp WHERE sp.sport=t.sport AND sp.status='PENDING')
    AND EXISTS(SELECT 1 FROM games g WHERE g.sport_title=t.sport::text
      AND g.commence_time BETWEEN NOW()-INTERVAL '7 days' AND NOW()+INTERVAL '7 days')
$function$;

CREATE OR REPLACE FUNCTION public.claim_guest_gift(p_token uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid UUID:=auth.uid(); u users%ROWTYPE; g guest_gifts%ROWTYPE; team_name TEXT; eligible BOOLEAN;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  -- Same lock order as trades and grants: the player first.
  SELECT * INTO u FROM users WHERE id=uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found.' USING ERRCODE='P0001'; END IF;
  SELECT * INTO g FROM guest_gifts WHERE token=p_token FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status','missing'); END IF;
  IF g.claimed_by=uid THEN RETURN jsonb_build_object('status','claimed'); END IF;
  IF g.claimed_by IS NOT NULL THEN RETURN jsonb_build_object('status','taken'); END IF;
  IF g.expires_at<=NOW() THEN RETURN jsonb_build_object('status','expired'); END IF;
  IF u.created_at<g.created_at THEN RETURN jsonb_build_object('status','existing'); END IF;
  IF EXISTS(SELECT 1 FROM guest_gifts WHERE claimed_by=uid)
    OR EXISTS(SELECT 1 FROM game_rewards WHERE user_id=uid AND key='guest') THEN
    RETURN jsonb_build_object('status','used');
  END IF;
  UPDATE guest_gifts SET claimed_by=uid,claimed_at=NOW() WHERE token=p_token;
  -- Locked mid-game is fine (it's the team they saw); gone from the market isn't.
  SELECT tp.current_price>=0.5 AND ss.is_active AND ss.trading_closed_at IS NULL
    AND NOT EXISTS(SELECT 1 FROM season_payouts sp WHERE sp.sport=t.sport AND sp.status='PENDING'),t.team_name
  INTO eligible,team_name
  FROM teams t JOIN team_prices tp ON tp.team_id=t.id JOIN sport_settings ss ON ss.sport=t.sport WHERE t.id=g.team_id;
  IF COALESCE(eligible,false) THEN
    -- Already watched open on the reel, so it goes straight to the portfolio.
    PERFORM gift_insert(uid,'guest','guest','Welcome gift',1,g.team_id,
      g.share-ARRAY['teamId','ticker','teamName','league','color','secondary','quantity','price','value'],true);
    PERFORM award_game_reward(uid,'guest-kept','milestone','Your '||team_name||' share is yours',0,
      'It’s in your portfolio now.');
  ELSIF NOT grant_share_opening(uid,'guest','guest','Welcome gift',1) THEN
    PERFORM award_game_reward(uid,'guest','guest','Welcome gift',25,'Your welcome gift.');
  END IF;
  RETURN jsonb_build_object('status','granted');
END;
$function$;

CREATE OR REPLACE FUNCTION public.take_friend_pick(p_offer uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid UUID:=auth.uid(); p friend_picks%ROWTYPE; team UUID; reward UUID; from_name TEXT;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  IF p_slot IS NULL OR p_slot NOT BETWEEN 0 AND 4 THEN RAISE EXCEPTION 'Pick one of the five.' USING ERRCODE='P0001'; END IF;
  PERFORM 1 FROM users WHERE id=uid FOR UPDATE;
  SELECT * INTO p FROM friend_picks WHERE id=p_offer AND user_id=uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'That pick is gone.' USING ERRCODE='P0001'; END IF;
  IF p.picked IS NOT NULL THEN RAISE EXCEPTION 'You already picked.' USING ERRCODE='P0001'; END IF;
  IF p.expires_at<=NOW() THEN RAISE EXCEPTION 'That pick expired.' USING ERRCODE='P0001'; END IF;
  -- Checked over all five so the error never hints at what's in a slot.
  IF EXISTS(SELECT 1 FROM unnest(p.teams) x(id) JOIN teams t ON t.id=x.id JOIN team_prices tp ON tp.team_id=t.id
    WHERE t.is_locked OR tp.current_price<0.5) THEN
    RAISE EXCEPTION 'One of these teams is playing. Try again after the game.' USING ERRCODE='P0001';
  END IF;
  IF EXISTS(SELECT 1 FROM unnest(p.teams) x(id) JOIN teams t ON t.id=x.id
    JOIN sport_settings ss ON ss.sport=t.sport WHERE ss.trading_closed_at IS NOT NULL) THEN
    RAISE EXCEPTION 'One of these sports is being settled. Try again after the payout.' USING ERRCODE='P0001';
  END IF;
  team:=p.teams[p_slot+1];
  SELECT public_username(username) INTO from_name FROM users WHERE id=p.source_user;
  reward:=gift_insert(uid,'pick:'||p.id,'pick','Friend pick',1,team,
    jsonb_build_object('from',COALESCE(from_name,'a friend')),true);
  UPDATE friend_picks SET picked=p_slot,picked_at=NOW(),reward_id=reward WHERE id=p.id;
  RETURN jsonb_build_object('slot',p_slot,
    'share',(SELECT share FROM game_rewards WHERE id=reward),
    'slots',(SELECT jsonb_agg(jsonb_build_object('ticker',t.team_abbreviation,'teamName',t.full_name,'league',t.sport,
      'color',t.color,'secondary',t.secondary_color,'price',tp.current_price) ORDER BY x.n)
      FROM unnest(p.teams) WITH ORDINALITY x(id,n) JOIN teams t ON t.id=x.id JOIN team_prices tp ON tp.team_id=t.id));
END;
$function$;

CREATE OR REPLACE FUNCTION public.allocate_empty_portfolio(p_user_id uuid, p_expected_balance numeric, p_created_before timestamp with time zone, p_quote_day date, p_allocations jsonb, p_dry_run boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  account users%ROWTYPE;
  leg RECORD;
  quote RECORD;
  spend NUMERIC := 0;
  remaining NUMERIC;
  chunk INTEGER;
  left_quantity INTEGER;
  tx_id UUID;
  tx_ids JSONB := '[]'::jsonb;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Service role required';
  END IF;
  IF p_dry_run IS NULL OR p_expected_balance IS NULL OR p_expected_balance < 0
    OR p_created_before IS NULL OR p_created_before > NOW()
    OR p_quote_day IS DISTINCT FROM (NOW() AT TIME ZONE 'America/Toronto')::date
    OR p_allocations IS NULL OR jsonb_typeof(p_allocations) <> 'array' THEN
    RAISE EXCEPTION 'Invalid allocation parameters';
  END IF;
  IF jsonb_array_length(p_allocations) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Expected 1 to 100 allocation positions';
  END IF;
  SELECT * INTO account FROM users WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND OR account.created_at > p_created_before THEN
    RAISE EXCEPTION 'User outside captured cohort';
  END IF;
  IF EXISTS(SELECT 1 FROM holdings WHERE user_id = p_user_id) THEN
    RETURN jsonb_build_object('status', 'SKIPPED_HAS_HOLDINGS');
  END IF;
  IF account.balance <> p_expected_balance THEN
    RAISE EXCEPTION 'Balance changed since allocation plan';
  END IF;
  IF EXISTS(
    SELECT 1 FROM jsonb_to_recordset(p_allocations) AS x(team_id UUID, quantity INTEGER, price NUMERIC)
    GROUP BY team_id HAVING count(*) > 1
  ) THEN RAISE EXCEPTION 'Duplicate allocation team'; END IF;

  FOR leg IN SELECT * FROM jsonb_to_recordset(p_allocations)
    AS x(team_id UUID, quantity INTEGER, price NUMERIC) ORDER BY team_id
  LOOP
    IF leg.team_id IS NULL OR leg.quantity IS NULL OR leg.quantity < 1
      OR leg.price IS NULL OR leg.price < 0.50 OR leg.price <> round(leg.price, 2) THEN
      RAISE EXCEPTION 'Invalid allocation position';
    END IF;
    SELECT t.sport, t.full_name, tp.current_price INTO quote
    FROM teams t JOIN team_prices tp ON tp.team_id=t.id
    JOIN sport_settings ss ON ss.sport=t.sport
    WHERE t.id=leg.team_id AND NOT t.is_locked AND ss.is_active AND ss.trading_closed_at IS NULL
      AND tp.current_price=leg.price AND tp.current_price>=0.50
      AND (tp.last_updated AT TIME ZONE 'America/Toronto')::date=p_quote_day
      AND NOT EXISTS(SELECT 1 FROM season_payouts sp WHERE sp.sport=t.sport AND sp.status='PENDING')
    FOR SHARE OF t,tp,ss;
    IF NOT FOUND THEN RAISE EXCEPTION 'Team quote changed or is not eligible'; END IF;
    spend := spend + round(leg.price * leg.quantity, 2);
  END LOOP;
  IF spend > account.balance THEN RAISE EXCEPTION 'Allocation exceeds balance'; END IF;
  IF p_dry_run THEN
    RETURN jsonb_build_object('status','DRY_RUN','spent',spend,'balance_after',account.balance-spend);
  END IF;

  remaining := account.balance;
  FOR leg IN SELECT * FROM jsonb_to_recordset(p_allocations)
    AS x(team_id UUID, quantity INTEGER, price NUMERIC) ORDER BY team_id
  LOOP
    SELECT sport, full_name INTO quote FROM teams WHERE id=leg.team_id;
    INSERT INTO holdings(user_id,team_id,sport,quantity,average_cost,total_cost)
    VALUES(p_user_id,leg.team_id,quote.sport,leg.quantity,leg.price,round(leg.quantity*leg.price,2));
    left_quantity := leg.quantity;
    WHILE left_quantity > 0 LOOP
      chunk := LEAST(left_quantity,500);
      remaining := remaining - round(chunk*leg.price,2);
      INSERT INTO transactions(user_id,type,team_id,quantity,price_per_share,amount,balance_after,fee,description,status)
      VALUES(p_user_id,'ALLOCATION',leg.team_id,chunk,leg.price,-round(chunk*leg.price,2),remaining,0,
        format('Portfolio allocation: %s shares of %s at %s',chunk,quote.full_name,format_sc(leg.price)),'COMPLETED')
      RETURNING id INTO tx_id;
      tx_ids := tx_ids || jsonb_build_array(tx_id);
      left_quantity := left_quantity-chunk;
    END LOOP;
  END LOOP;
  UPDATE users SET balance=remaining WHERE id=p_user_id;
  RETURN jsonb_build_object('status','ALLOCATED','spent',spend,'balance_after',remaining,'transaction_ids',tx_ids);
END;
$function$;

CREATE OR REPLACE FUNCTION public.reallocate_seeded_portfolio(p_user_id uuid, p_expected_balance numeric, p_expected_allocation jsonb, p_created_before timestamp with time zone, p_quote_day date, p_allocations jsonb, p_dry_run boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  account users%ROWTYPE;
  leg RECORD;
  quote RECORD;
  held holdings%ROWTYPE;
  refund NUMERIC := 0;
  spend NUMERIC := 0;
  remaining NUMERIC;
  chunk INTEGER;
  left_quantity INTEGER;
  tx_id UUID;
  tx_ids JSONB := '[]'::jsonb;
  ledger JSONB;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Service role required';
  END IF;
  IF p_dry_run IS NULL OR p_expected_balance IS NULL OR p_expected_balance < 0
    OR p_created_before IS NULL OR p_created_before > NOW() - INTERVAL '7 days'
    OR p_quote_day IS DISTINCT FROM (NOW() AT TIME ZONE 'America/Toronto')::date
    OR p_expected_allocation IS NULL OR jsonb_typeof(p_expected_allocation) <> 'array'
    OR p_allocations IS NULL OR jsonb_typeof(p_allocations) <> 'array' THEN
    RAISE EXCEPTION 'Invalid reallocation parameters';
  END IF;
  IF jsonb_array_length(p_allocations) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Expected 1 to 100 allocation positions';
  END IF;
  SELECT * INTO account FROM users WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND OR account.created_at > p_created_before THEN
    RAISE EXCEPTION 'User outside captured cohort';
  END IF;
  IF EXISTS(SELECT 1 FROM transactions WHERE user_id = p_user_id AND type IN ('BUY','SELL')) THEN
    RETURN jsonb_build_object('status', 'SKIPPED_HAS_TRADED');
  END IF;
  IF account.balance <> p_expected_balance THEN
    RAISE EXCEPTION 'Balance changed since reallocation plan';
  END IF;
  SELECT COALESCE(jsonb_agg(jsonb_build_object('team_id', team_id, 'quantity', quantity, 'cost', cost) ORDER BY team_id), '[]'::jsonb)
  INTO ledger
  FROM (SELECT team_id, sum(quantity)::int AS quantity, -sum(amount) AS cost
    FROM transactions WHERE user_id = p_user_id AND type = 'ALLOCATION' GROUP BY team_id) a;
  IF ledger = '[]'::jsonb OR ledger IS DISTINCT FROM (
    SELECT jsonb_agg(jsonb_build_object('team_id', team_id, 'quantity', quantity, 'cost', cost) ORDER BY team_id)
    FROM jsonb_to_recordset(p_expected_allocation) AS x(team_id UUID, quantity INTEGER, cost NUMERIC)
  ) THEN
    RAISE EXCEPTION 'Allocation ledger changed since reallocation plan';
  END IF;
  -- Every allocated position must still be fully held (seeded shares cannot be sold).
  FOR leg IN SELECT * FROM jsonb_to_recordset(ledger) AS x(team_id UUID, quantity INTEGER, cost NUMERIC) LOOP
    SELECT * INTO held FROM holdings WHERE user_id = p_user_id AND team_id = leg.team_id FOR UPDATE;
    IF NOT FOUND OR held.quantity < leg.quantity OR held.total_cost < leg.cost THEN
      RAISE EXCEPTION 'Seeded position is no longer fully held';
    END IF;
    refund := refund + leg.cost;
  END LOOP;
  IF EXISTS(
    SELECT 1 FROM jsonb_to_recordset(p_allocations) AS x(team_id UUID, quantity INTEGER, price NUMERIC)
    GROUP BY team_id HAVING count(*) > 1
  ) THEN RAISE EXCEPTION 'Duplicate allocation team'; END IF;

  FOR leg IN SELECT * FROM jsonb_to_recordset(p_allocations)
    AS x(team_id UUID, quantity INTEGER, price NUMERIC) ORDER BY team_id
  LOOP
    IF leg.team_id IS NULL OR leg.quantity IS NULL OR leg.quantity < 1
      OR leg.price IS NULL OR leg.price < 0.50 OR leg.price <> round(leg.price, 2) THEN
      RAISE EXCEPTION 'Invalid allocation position';
    END IF;
    SELECT t.sport INTO quote
    FROM teams t JOIN team_prices tp ON tp.team_id=t.id
    JOIN sport_settings ss ON ss.sport=t.sport
    WHERE t.id=leg.team_id AND NOT t.is_locked AND ss.is_active AND ss.trading_closed_at IS NULL
      AND tp.current_price=leg.price AND tp.current_price>=0.50
      AND (tp.last_updated AT TIME ZONE 'America/Toronto')::date=p_quote_day
      AND NOT EXISTS(SELECT 1 FROM season_payouts sp WHERE sp.sport=t.sport AND sp.status='PENDING')
    FOR SHARE OF t,tp,ss;
    IF NOT FOUND THEN RAISE EXCEPTION 'Team quote changed or is not eligible'; END IF;
    spend := spend + round(leg.price * leg.quantity, 2);
  END LOOP;
  IF spend > account.balance + refund THEN RAISE EXCEPTION 'Allocation exceeds balance'; END IF;
  IF p_dry_run THEN
    RETURN jsonb_build_object('status','DRY_RUN','refund',refund,'spent',spend,
      'balance_after',account.balance+refund-spend);
  END IF;

  -- Return the seeded shares at cost; reward shares merged into a row stay.
  FOR leg IN SELECT * FROM jsonb_to_recordset(ledger) AS x(team_id UUID, quantity INTEGER, cost NUMERIC) LOOP
    DELETE FROM holdings WHERE user_id=p_user_id AND team_id=leg.team_id AND quantity=leg.quantity;
    UPDATE holdings SET quantity=quantity-leg.quantity, total_cost=total_cost-leg.cost,
      average_cost=round((total_cost-leg.cost)/(quantity-leg.quantity),2), last_updated_at=NOW()
    WHERE user_id=p_user_id AND team_id=leg.team_id AND quantity>leg.quantity;
  END LOOP;
  -- One clean allocation record per account, not a buy-and-sell history.
  DELETE FROM transactions WHERE user_id=p_user_id AND type='ALLOCATION';

  remaining := account.balance + refund;
  FOR leg IN SELECT * FROM jsonb_to_recordset(p_allocations)
    AS x(team_id UUID, quantity INTEGER, price NUMERIC) ORDER BY team_id
  LOOP
    SELECT sport, full_name INTO quote FROM teams WHERE id=leg.team_id;
    INSERT INTO holdings(user_id,team_id,sport,quantity,average_cost,total_cost)
    VALUES(p_user_id,leg.team_id,quote.sport,leg.quantity,leg.price,round(leg.quantity*leg.price,2))
    ON CONFLICT(user_id,team_id) DO UPDATE SET
      quantity=holdings.quantity+EXCLUDED.quantity,
      total_cost=holdings.total_cost+EXCLUDED.total_cost,
      average_cost=round((holdings.total_cost+EXCLUDED.total_cost)/(holdings.quantity+EXCLUDED.quantity),2),
      last_updated_at=NOW();
    left_quantity := leg.quantity;
    WHILE left_quantity > 0 LOOP
      chunk := LEAST(left_quantity,500);
      remaining := remaining - round(chunk*leg.price,2);
      INSERT INTO transactions(user_id,type,team_id,quantity,price_per_share,amount,balance_after,fee,description,status)
      VALUES(p_user_id,'ALLOCATION',leg.team_id,chunk,leg.price,-round(chunk*leg.price,2),remaining,0,
        format('Portfolio allocation: %s shares of %s at %s',chunk,quote.full_name,format_sc(leg.price)),'COMPLETED')
      RETURNING id INTO tx_id;
      tx_ids := tx_ids || jsonb_build_array(tx_id);
      left_quantity := left_quantity-chunk;
    END LOOP;
  END LOOP;
  UPDATE users SET balance=remaining WHERE id=p_user_id;
  RETURN jsonb_build_object('status','REALLOCATED','refund',refund,'spent',spend,
    'balance_after',remaining,'transaction_ids',tx_ids);
END;
$function$;

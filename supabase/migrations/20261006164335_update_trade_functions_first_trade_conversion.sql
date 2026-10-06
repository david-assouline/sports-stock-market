-- Return first-trade eligibility from the existing locked trade transaction.
-- Additive JSON field: older apps ignore it; failed trades never return it.
-- Existing transaction indexes cover user_id. No new tables or grants required.
-- Roll back by restoring the two previous function bodies; balances and ledger
-- behavior are otherwise unchanged.

CREATE OR REPLACE FUNCTION public.execute_buy(p_team_id uuid, p_quantity integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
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

  -- Buys into an off-season sport are blocked: prices stop refreshing, so
  -- they would be stale. Sells are never gated — holders can always exit.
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
  SELECT balance INTO v_balance FROM users WHERE id = v_user_id FOR UPDATE;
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
  UPDATE users SET balance = v_new_balance, last_trade_at = NOW() WHERE id = v_user_id;

  -- Both trade functions hold the same user's row lock. The next concurrent
  -- trade sees this completed transaction, even when it came from another device.
  -- Historical completed buys/sells count; bonuses and payouts do not.
  SELECT NOT EXISTS (
    SELECT 1 FROM transactions
    WHERE user_id = v_user_id AND type IN ('BUY', 'SELL') AND status = 'COMPLETED'
  ) INTO v_is_first_trade;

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
$$;

CREATE OR REPLACE FUNCTION public.execute_sell(p_team_id UUID, p_quantity INTEGER)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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

  SELECT current_price INTO v_price FROM team_prices WHERE team_id = p_team_id;
  IF v_price IS NULL THEN
    RAISE EXCEPTION 'Team pricing data not found' USING ERRCODE = 'P0001', DETAIL = 'PRICE_NOT_FOUND';
  END IF;

  SELECT balance INTO v_balance FROM users WHERE id = v_user_id FOR UPDATE;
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
  UPDATE users SET balance = v_new_balance, last_trade_at = NOW() WHERE id = v_user_id;

  -- Both trade functions hold the same user's row lock. The next concurrent
  -- trade sees this completed transaction, even when it came from another device.
  -- Historical completed buys/sells count; bonuses and payouts do not.
  SELECT NOT EXISTS (
    SELECT 1 FROM transactions
    WHERE user_id = v_user_id AND type IN ('BUY', 'SELL') AND status = 'COMPLETED'
  ) INTO v_is_first_trade;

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
$$;

-- Player-facing trade errors no longer spell out "SC" (the brand writes
-- amounts with the coin glyph, which plain error text can't show). The app
-- shows these messages as-is, including on older app versions.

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

  INSERT INTO transactions (user_id, type, team_id, quantity, price_per_share, amount, balance_after, fee, description, status)
  VALUES (
    v_user_id, 'BUY', p_team_id, p_quantity, v_price, -v_cost, v_new_balance, 0,
    format('Bought %s shares of %s at %s', p_quantity, v_team.full_name, format_sc(v_price)),
    'COMPLETED'
  )
  RETURNING id INTO v_txn_id;

  RETURN jsonb_build_object(
    'transaction_id', v_txn_id,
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

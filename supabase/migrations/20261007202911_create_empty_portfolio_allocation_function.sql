-- Restricted administrative allocation. Every account is atomic and checked
-- again under the same row lock used by trades and daily share awards.
CREATE FUNCTION public.allocate_empty_portfolio(
  p_user_id UUID,
  p_expected_balance NUMERIC,
  p_created_before TIMESTAMPTZ,
  p_quote_day DATE,
  p_allocations JSONB,
  p_dry_run BOOLEAN DEFAULT true
) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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
    WHERE t.id=leg.team_id AND NOT t.is_locked AND ss.is_active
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
$$;
REVOKE ALL ON FUNCTION public.allocate_empty_portfolio(UUID,NUMERIC,TIMESTAMPTZ,DATE,JSONB,BOOLEAN) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.allocate_empty_portfolio(UUID,NUMERIC,TIMESTAMPTZ,DATE,JSONB,BOOLEAN) TO service_role;

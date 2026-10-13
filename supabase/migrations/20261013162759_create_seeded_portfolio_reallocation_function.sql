-- Restricted administrative re-roll of an October 7 seeded portfolio. The
-- account must never have placed a trade; its ALLOCATION ledger must match the
-- reviewed plan exactly. Allocated shares are returned at cost (free shares
-- from rewards stay), the old ALLOCATION entries are replaced, and the whole
-- balance is reallocated at today's quotes. Atomic per account, under the
-- same row lock used by trades and share awards.
CREATE FUNCTION public.reallocate_seeded_portfolio(
  p_user_id UUID,
  p_expected_balance NUMERIC,
  p_expected_allocation JSONB,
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
    WHERE t.id=leg.team_id AND NOT t.is_locked AND ss.is_active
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
$$;
REVOKE ALL ON FUNCTION public.reallocate_seeded_portfolio(UUID,NUMERIC,JSONB,TIMESTAMPTZ,DATE,JSONB,BOOLEAN) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reallocate_seeded_portfolio(UUID,NUMERIC,JSONB,TIMESTAMPTZ,DATE,JSONB,BOOLEAN) TO service_role;

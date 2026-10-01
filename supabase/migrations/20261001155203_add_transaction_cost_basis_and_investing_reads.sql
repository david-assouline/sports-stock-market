-- Persist cost basis at execution, without changing balances or positions during backfill.
ALTER TABLE public.transactions
  ADD COLUMN cost_basis NUMERIC(12,2) CHECK (cost_basis >= 0),
  ADD COLUMN realized_pnl NUMERIC(12,2),
  ADD COLUMN season_payout_id UUID REFERENCES public.season_payouts(id) ON DELETE RESTRICT;
CREATE INDEX idx_transactions_player_cursor ON public.transactions(user_id, created_at DESC, id DESC);
CREATE UNIQUE INDEX idx_transactions_season_position ON public.transactions(season_payout_id, user_id, team_id)
  WHERE season_payout_id IS NOT NULL;

-- Only the owner-approved fresh start gives a known zero-position baseline.
-- Verify reconstructed remaining quantity AND cost against current holdings.
DO $$
DECLARE
  pair RECORD; tx RECORD; q INTEGER; cost NUMERIC; basis NUMERIC; valid BOOLEAN;
  actual_q INTEGER; actual_cost NUMERIC;
BEGIN
  FOR pair IN
    SELECT DISTINCT t.user_id, t.team_id, reset.at
    FROM transactions t
    JOIN LATERAL (
      SELECT max(created_at) AS at FROM transactions r WHERE r.user_id=t.user_id
      AND r.type='DEPOSIT' AND r.description='Fresh start: balance set to 1,000 SC for the relaunch'
    ) reset ON reset.at IS NOT NULL
    WHERE t.team_id IS NOT NULL AND t.created_at > reset.at AND t.status='COMPLETED'
  LOOP
    q:=0; cost:=0; valid:=true;
    FOR tx IN SELECT * FROM transactions WHERE user_id=pair.user_id AND team_id=pair.team_id
      AND created_at>pair.at AND status='COMPLETED' ORDER BY created_at,id
    LOOP
      IF tx.type='BUY' THEN
        q:=q+tx.quantity; cost:=cost+tx.amount;
      ELSIF tx.type IN ('SELL','CHAMPIONSHIP','EXPIRY','SEASON_PAYOUT') THEN
        IF tx.quantity IS NULL OR q<tx.quantity OR q=0 THEN valid:=false; EXIT; END IF;
        basis:=round(cost*tx.quantity/q,2);
        UPDATE transactions SET cost_basis=basis, realized_pnl=amount-fee-basis WHERE id=tx.id;
        cost:=cost-basis; q:=q-tx.quantity;
      END IF;
    END LOOP;
    SELECT COALESCE(sum(quantity),0),COALESCE(sum(total_cost),0) INTO actual_q,actual_cost
      FROM holdings WHERE user_id=pair.user_id AND team_id=pair.team_id;
    IF NOT valid OR q<>actual_q OR abs(cost-actual_cost)>0.01 THEN
      UPDATE transactions SET cost_basis=NULL,realized_pnl=NULL
      WHERE user_id=pair.user_id AND team_id=pair.team_id AND created_at>pair.at;
    END IF;
  END LOOP;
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

  INSERT INTO transactions (user_id, type, team_id, quantity, price_per_share, amount, balance_after, fee, description, status, cost_basis, realized_pnl)
  VALUES (
    v_user_id, 'SELL', p_team_id, p_quantity, v_price, v_revenue, v_new_balance, 0,
    format('Sold %s shares of %s at %s', p_quantity, v_team.full_name, format_sc(v_price)),
    'COMPLETED', v_cost_basis, v_revenue - v_cost_basis
  )
  RETURNING id INTO v_txn_id;

  RETURN jsonb_build_object(
    'transaction_id', v_txn_id,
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



-- Each player settlement locks the same balance row as trading and is all-or-nothing.
CREATE FUNCTION public.settle_season_player(p_payout_id UUID,p_user_id UUID,p_purchased_before TIMESTAMPTZ DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE season season_payouts%ROWTYPE; h holdings%ROWTYPE; balance_now NUMERIC; paid NUMERIC:=0; amount_now NUMERIC; retired INTEGER:=0;
BEGIN
  SELECT * INTO season FROM season_payouts WHERE id=p_payout_id;
  IF NOT FOUND OR season.status<>'PENDING' THEN RAISE EXCEPTION 'Season payout is not pending'; END IF;
  SELECT balance INTO balance_now FROM users WHERE id=p_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found'; END IF;
  FOR h IN SELECT * FROM holdings WHERE user_id=p_user_id AND sport=season.sport
    AND (p_purchased_before IS NULL OR first_purchased_at<=p_purchased_before)
    ORDER BY id FOR UPDATE
  LOOP
    -- A retry must not settle a new position for a team already processed in this run.
    IF EXISTS(SELECT 1 FROM transactions WHERE season_payout_id=p_payout_id AND user_id=p_user_id AND team_id=h.team_id) THEN CONTINUE; END IF;
    amount_now:=CASE WHEN h.team_id=season.champion_team_id THEN h.quantity*season.payout_per_share ELSE 0 END;
    balance_now:=balance_now+amount_now; paid:=paid+amount_now; retired:=retired+h.quantity;
    INSERT INTO transactions(user_id,type,team_id,quantity,price_per_share,amount,balance_after,fee,description,status,cost_basis,realized_pnl,season_payout_id)
    VALUES(p_user_id,CASE WHEN h.team_id=season.champion_team_id THEN 'CHAMPIONSHIP'::transaction_type ELSE 'EXPIRY'::transaction_type END,
      h.team_id,h.quantity,CASE WHEN h.team_id=season.champion_team_id THEN season.payout_per_share ELSE 0 END,
      amount_now,balance_now,0,'Season settled','COMPLETED',h.total_cost,amount_now-h.total_cost,p_payout_id);
    DELETE FROM holdings WHERE id=h.id;
  END LOOP;
  UPDATE users SET balance=balance_now WHERE id=p_user_id;
  RETURN jsonb_build_object('paid',paid,'retired_shares',retired);
END;
$$;
REVOKE ALL ON FUNCTION public.settle_season_player(UUID,UUID,TIMESTAMPTZ) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.settle_season_player(UUID,UUID,TIMESTAMPTZ) TO service_role;

-- Explicit public gameplay reads: no auth identities, emails, or administrative data.
CREATE FUNCTION public.get_investing_summary(p_user_id UUID DEFAULT auth.uid())
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE since_at TIMESTAMPTZ; result JSONB;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to view game activity'; END IF;
  SELECT COALESCE((SELECT max(created_at) FROM transactions WHERE user_id=p_user_id AND type='DEPOSIT'
    AND description='Fresh start: balance set to 1,000 SC for the relaunch'),created_at) INTO since_at FROM users WHERE id=p_user_id;
  SELECT jsonb_build_object('since',since_at,'realized_pnl',COALESCE(sum(realized_pnl),0),
    'cost_basis',COALESCE(sum(cost_basis) FILTER(WHERE realized_pnl IS NOT NULL),0),
    'unknown_count',count(*) FILTER(WHERE realized_pnl IS NULL),
    'settlement_pnl',COALESCE(sum(realized_pnl) FILTER(WHERE type<>'SELL'),0))
  INTO result FROM transactions WHERE user_id=p_user_id AND status='COMPLETED'
    AND type IN ('SELL','CHAMPIONSHIP','EXPIRY','SEASON_PAYOUT') AND created_at>=since_at;
  RETURN result;
END;
$$;

CREATE FUNCTION public.get_player_activity(p_user_id UUID DEFAULT auth.uid(),p_kind TEXT DEFAULT 'all',
  p_before TIMESTAMPTZ DEFAULT NULL,p_before_id UUID DEFAULT NULL,p_limit INTEGER DEFAULT 30)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result JSONB;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to view game activity'; END IF;
  IF p_kind NOT IN ('all','trades','seasons') OR (p_before IS NULL)<>(p_before_id IS NULL) THEN RAISE EXCEPTION 'Invalid activity filter or cursor'; END IF;
  SELECT COALESCE(jsonb_agg(row ORDER BY row.created_at DESC,row.id DESC),'[]'::jsonb) INTO result FROM (
    SELECT t.id,t.type,t.quantity,t.price_per_share,t.amount,t.fee,t.balance_after,t.status,t.created_at,
      t.cost_basis,t.realized_pnl,t.team_id,x.full_name AS team_name,x.sport,
      s.season_year,c.full_name AS champion_name,
      CASE WHEN t.type='DEPOSIT' AND t.description='Fresh start: balance set to 1,000 SC for the relaunch' THEN true ELSE false END AS fresh_start
    FROM transactions t LEFT JOIN teams x ON x.id=t.team_id
    LEFT JOIN season_payouts s ON s.id=t.season_payout_id
    LEFT JOIN teams c ON c.id=s.champion_team_id
    WHERE t.user_id=p_user_id
      AND (p_kind='all' OR (p_kind='trades' AND t.type IN ('BUY','SELL'))
        OR (p_kind='seasons' AND t.type IN ('CHAMPIONSHIP','EXPIRY','SEASON_PAYOUT')))
      AND (p_before IS NULL OR (t.created_at,t.id)<(p_before,p_before_id))
    ORDER BY t.created_at DESC,t.id DESC LIMIT LEAST(GREATEST(p_limit,1),100)
  ) row;
  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.get_investing_summary(UUID),public.get_player_activity(UUID,TEXT,TIMESTAMPTZ,UUID,INTEGER) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_investing_summary(UUID),public.get_player_activity(UUID,TEXT,TIMESTAMPTZ,UUID,INTEGER) TO authenticated;

CREATE FUNCTION public.get_team_game(p_team_id UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result JSONB;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to view games'; END IF;
  SELECT to_jsonb(g) INTO result FROM games g JOIN teams t ON t.id=p_team_id
    AND g.sport_title=t.sport::text
    AND (lower(g.home_team)=lower(t.full_name) OR lower(g.away_team)=lower(t.full_name))
  WHERE NOT g.completed AND g.commence_time>=now()-interval '6 hours'
  ORDER BY g.commence_time LIMIT 1;
  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.get_team_game(UUID) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_team_game(UUID) TO authenticated;

-- BUY ledger amounts are cash outflows; reconstruct basis from their absolute cost.
-- New players also have a known zero-position baseline at account creation.
ALTER TABLE public.season_payouts ADD COLUMN purchased_before TIMESTAMPTZ;

DO $$
DECLARE
  pair RECORD; tx RECORD; q INTEGER; cost NUMERIC; basis NUMERIC; valid BOOLEAN;
  actual_q INTEGER; actual_cost NUMERIC;
BEGIN
  FOR pair IN
    SELECT DISTINCT t.user_id, t.team_id, reset.at
    FROM transactions t
    JOIN LATERAL (
      SELECT COALESCE((SELECT max(created_at) FROM transactions r WHERE r.user_id=t.user_id
      AND r.type='DEPOSIT' AND r.description='Fresh start: balance set to 1,000 SC for the relaunch'),
      (SELECT created_at FROM users WHERE id=t.user_id AND created_at>='2026-10-01T05:41:08Z')) AS at
    ) reset ON reset.at IS NOT NULL
    WHERE t.team_id IS NOT NULL AND t.created_at > reset.at AND t.status='COMPLETED'
  LOOP
    q:=0; cost:=0; valid:=true;
    FOR tx IN SELECT * FROM transactions WHERE user_id=pair.user_id AND team_id=pair.team_id
      AND created_at>pair.at AND status='COMPLETED' ORDER BY created_at,id
    LOOP
      IF tx.type='BUY' THEN
        q:=q+tx.quantity; cost:=cost+abs(tx.amount);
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


CREATE OR REPLACE FUNCTION public.settle_season_player(p_payout_id UUID,p_user_id UUID,p_purchased_before TIMESTAMPTZ DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE season season_payouts%ROWTYPE; h holdings%ROWTYPE; balance_now NUMERIC; paid NUMERIC:=0; amount_now NUMERIC; retired INTEGER:=0;
BEGIN
  SELECT * INTO season FROM season_payouts WHERE id=p_payout_id;
  IF p_purchased_before IS DISTINCT FROM season.purchased_before THEN RAISE EXCEPTION 'Settlement cutoff does not match the run'; END IF;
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

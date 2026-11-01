-- A payout retry skips players an earlier attempt already settled. Before,
-- it skipped only teams already processed, so a position in a new team opened
-- between attempts (with trading reopened by hand) was retired for 0 or paid.
CREATE OR REPLACE FUNCTION public.settle_season_player(p_payout_id uuid, p_user_id uuid, p_purchased_before timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE season season_payouts%ROWTYPE; h holdings%ROWTYPE; balance_now NUMERIC; paid NUMERIC:=0; amount_now NUMERIC; retired INTEGER:=0;
BEGIN
  SELECT * INTO season FROM season_payouts WHERE id=p_payout_id;
  IF p_purchased_before IS DISTINCT FROM season.purchased_before THEN RAISE EXCEPTION 'Settlement cutoff does not match the run'; END IF;
  IF NOT FOUND OR season.status<>'PENDING' THEN RAISE EXCEPTION 'Season payout is not pending'; END IF;
  SELECT balance INTO balance_now FROM users WHERE id=p_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found'; END IF;
  -- A player settles in one transaction, so any row on this payout means an
  -- earlier attempt already settled all of them. What they hold now was
  -- opened after that (only possible if trading was reopened by hand) and
  -- belongs to the next season: leave it alone.
  IF EXISTS(SELECT 1 FROM transactions WHERE season_payout_id=p_payout_id AND user_id=p_user_id) THEN
    RETURN jsonb_build_object('paid',0,'retired_shares',0,'already_settled',true);
  END IF;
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
$function$;

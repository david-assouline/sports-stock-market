-- Gift sends, invite holds and trade-ups move shares out of a holding and cut
-- its total_cost by their basis, but their EXPIRY rows recorded no basis, so
-- replaying the ledger didn't reconcile with holdings. They now record it in
-- transferred_cost. cost_basis and realized_pnl stay 0 on purpose: the app's
-- Activity detail and investing summary read those, and these transfers are
-- not investing results. New rows only.
ALTER TABLE public.transactions ADD COLUMN transferred_cost numeric;
COMMENT ON COLUMN public.transactions.transferred_cost IS
  'Cost basis that left a holding without a sale (gift send, invite hold, trade-up). Not part of realized P&L.';

CREATE OR REPLACE FUNCTION public.send_gift_share(p_friend uuid, p_team uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid UUID:=auth.uid(); reason TEXT; avail INTEGER; h holdings%ROWTYPE; balance_now NUMERIC; basis NUMERIC;
  price_now NUMERIC; team_name TEXT; friend_name TEXT; my_name TEXT; tx UUID; send_id UUID;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  IF p_friend IS NULL OR p_friend=uid THEN RAISE EXCEPTION 'Pick a friend.' USING ERRCODE='P0001'; END IF;
  -- Both players, in a fixed order (the sender's holdings and the friend's
  -- grant), before anything is read.
  PERFORM 1 FROM users WHERE id IN (uid,p_friend) ORDER BY id FOR UPDATE;
  reason:=share_send_block(uid,p_friend);
  IF reason IS NOT NULL THEN RAISE EXCEPTION '%',reason USING ERRCODE='P0001'; END IF;
  SELECT available,price INTO avail,price_now FROM gift_sendable_shares(uid) WHERE team_id=p_team;
  IF COALESCE(avail,0)<1 THEN RAISE EXCEPTION 'Pick a share from an opened gift.' USING ERRCODE='P0001'; END IF;
  SELECT balance,public_username(username) INTO balance_now,my_name FROM users WHERE id=uid;
  SELECT public_username(username) INTO friend_name FROM users WHERE id=p_friend;
  SELECT full_name INTO team_name FROM teams WHERE id=p_team;
  SELECT * INTO h FROM holdings WHERE user_id=uid AND team_id=p_team FOR UPDATE;
  basis:=round(h.total_cost/h.quantity,2);
  IF h.quantity=1 THEN
    DELETE FROM holdings WHERE id=h.id;
  ELSE
    UPDATE holdings SET quantity=quantity-1,total_cost=GREATEST(0,total_cost-basis),last_updated_at=NOW() WHERE id=h.id;
  END IF;
  INSERT INTO transactions(user_id,type,team_id,quantity,price_per_share,amount,balance_after,fee,description,status,cost_basis,realized_pnl,transferred_cost)
  VALUES(uid,'EXPIRY',p_team,1,price_now,0,balance_now,0,'Sent 1 share of '||team_name||' to '||friend_name,'COMPLETED',0,0,basis)
  RETURNING id INTO tx;
  INSERT INTO game_share_sends(sender_id,recipient_id,team_id,price,sender_day,transaction_id)
  VALUES(uid,p_friend,p_team,price_now,player_today(uid),tx) RETURNING id INTO send_id;
  IF gift_insert(p_friend,'sent:'||send_id,'sent',my_name,1,p_team,jsonb_build_object('from',my_name)) IS NULL THEN
    RAISE EXCEPTION 'Could not send that share. Try again.' USING ERRCODE='P0001';
  END IF;
  RETURN jsonb_build_object('teamName',team_name,'friend',friend_name);
END;
$function$;

CREATE OR REPLACE FUNCTION public.hold_invite_share(p_team uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid UUID:=auth.uid(); avail INTEGER; price_now NUMERIC; balance_now NUMERIC; h holdings%ROWTYPE;
  basis NUMERIC; team_name TEXT; tx UUID;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  -- Same lock as trades and sends, before anything is read.
  SELECT balance INTO balance_now FROM users WHERE id=uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found.' USING ERRCODE='P0001'; END IF;
  PERFORM invite_share_expire(uid);
  IF EXISTS(SELECT 1 FROM invite_gift_shares WHERE sender_id=uid AND status='pending') THEN
    RAISE EXCEPTION 'Your invite already has a share.' USING ERRCODE='P0001';
  END IF;
  SELECT available,price INTO avail,price_now FROM gift_sendable_shares(uid) WHERE team_id=p_team;
  IF COALESCE(avail,0)<1 THEN RAISE EXCEPTION 'Pick a share from an opened gift.' USING ERRCODE='P0001'; END IF;
  SELECT full_name INTO team_name FROM teams WHERE id=p_team;
  SELECT * INTO h FROM holdings WHERE user_id=uid AND team_id=p_team FOR UPDATE;
  basis:=round(h.total_cost/h.quantity,2);
  IF h.quantity=1 THEN
    DELETE FROM holdings WHERE id=h.id;
  ELSE
    UPDATE holdings SET quantity=quantity-1,total_cost=GREATEST(0,total_cost-basis),last_updated_at=NOW() WHERE id=h.id;
  END IF;
  INSERT INTO transactions(user_id,type,team_id,quantity,price_per_share,amount,balance_after,fee,description,status,cost_basis,realized_pnl,transferred_cost)
  VALUES(uid,'EXPIRY',p_team,1,price_now,0,balance_now,0,'Added 1 share of '||team_name||' to your invite','COMPLETED',0,0,basis)
  RETURNING id INTO tx;
  INSERT INTO invite_gift_shares(sender_id,team_id,price,basis,hold_tx) VALUES(uid,p_team,price_now,basis,tx);
  RETURN invite_share_state(uid);
END;
$function$;

CREATE OR REPLACE FUNCTION public.trade_up_gifts(p_tier text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid UUID:=auth.uid(); nxt TEXT:=gift_next_tier(p_tier); need INTEGER:=5; take INTEGER;
  k TEXT:='tradeup:'||gen_random_uuid(); r RECORD; h holdings%ROWTYPE; balance_now NUMERIC; basis NUMERIC;
  tx UUID; team_name TEXT; reward game_rewards%ROWTYPE;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  IF nxt IS NULL THEN RAISE EXCEPTION 'Pick Common, Rare, Epic or Elite shares.' USING ERRCODE='P0001'; END IF;
  -- Same lock as trades and grants, taken before reading what's held.
  SELECT balance INTO balance_now FROM users WHERE id=uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found.' USING ERRCODE='P0001'; END IF;
  FOR r IN SELECT * FROM gift_trade_up_shares(uid) s WHERE s.tier=p_tier ORDER BY s.price,s.team_id LOOP
    take:=LEAST(need,r.available);
    SELECT * INTO h FROM holdings WHERE user_id=uid AND team_id=r.team_id FOR UPDATE;
    basis:=round(h.total_cost*take/h.quantity,2);
    IF h.quantity=take THEN
      DELETE FROM holdings WHERE id=h.id;
    ELSE
      UPDATE holdings SET quantity=quantity-take,total_cost=GREATEST(0,total_cost-basis),last_updated_at=NOW() WHERE id=h.id;
    END IF;
    SELECT full_name INTO team_name FROM teams WHERE id=r.team_id;
    INSERT INTO transactions(user_id,type,team_id,quantity,price_per_share,amount,balance_after,fee,description,status,cost_basis,realized_pnl,transferred_cost)
    VALUES(uid,'EXPIRY',r.team_id,take,r.price,0,balance_now,0,
      'Trade-up: '||take||CASE WHEN take=1 THEN ' share of ' ELSE ' shares of ' END||team_name||' traded for '
        ||CASE WHEN nxt IN ('epic','elite') THEN 'an ' ELSE 'a ' END||initcap(nxt)||' gift','COMPLETED',0,0,basis)
    RETURNING id INTO tx;
    INSERT INTO game_trade_up_inputs(user_id,trade_up_key,team_id,tier,quantity,price,transaction_id)
    VALUES(uid,k,r.team_id,p_tier,take,r.price,tx);
    need:=need-take;
    EXIT WHEN need=0;
  END LOOP;
  IF need>0 THEN
    RAISE EXCEPTION 'You need 5 gifted % shares to trade up.',initcap(p_tier) USING ERRCODE='P0001';
  END IF;
  IF NOT grant_share_opening(uid,k,'tradeup','Trade-up',1,nxt) THEN
    RAISE EXCEPTION 'No % team is in the draw right now. Try again later.',initcap(nxt) USING ERRCODE='P0001';
  END IF;
  SELECT * INTO reward FROM game_rewards WHERE user_id=uid AND key=k;
  RETURN jsonb_build_object('id',reward.id,'key',k,'tier',nxt);
END;
$function$;

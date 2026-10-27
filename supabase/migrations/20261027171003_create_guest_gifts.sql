-- Backlog #10: a guest opens their first gift before signing up.
--
-- The app keeps a random install token (UUID) on the device. draw_guest_gift
-- draws one Epic+ team for that token (the same Epic-first rule as a new
-- player's first gifts) and holds it for 7 days. Asking again with the same
-- token returns the same team, so the team shown is the team received.
-- Nothing touches holdings, balances or the ledger until a signed-in,
-- brand-new account claims it.
--
-- claim_guest_gift runs once the account is set up. It grants the held team
-- at its current price, once per account and once per token, and only to an
-- account created after the draw (an existing account can't mint a gift by
-- signing out). If the held team has left the draw (eliminated, under
-- 0.50 SC, season paying out), a fresh Epic-first gift is drawn instead.
--
-- Abuse limits for the anonymous RPC: 5 draws per network per day (hashed
-- first X-Forwarded-For hop) and 300 draws per hour overall.

CREATE TABLE public.guest_gifts (
  token UUID PRIMARY KEY,
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  share JSONB NOT NULL,
  client_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  claimed_by UUID UNIQUE REFERENCES public.users(id) ON DELETE SET NULL,
  claimed_at TIMESTAMPTZ
);
CREATE INDEX guest_gifts_client_idx ON public.guest_gifts(client_key,created_at);
CREATE INDEX guest_gifts_created_idx ON public.guest_gifts(created_at);
-- No policies: only the two functions below read or write it.
ALTER TABLE public.guest_gifts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.guest_gifts FROM anon,authenticated;

CREATE OR REPLACE FUNCTION public.draw_guest_gift(p_token UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE g guest_gifts%ROWTYPE; ip TEXT; client TEXT; pick RECORD; floor_price NUMERIC:=5; snapshot JSONB;
BEGIN
  IF p_token IS NULL THEN RAISE EXCEPTION 'Missing token.' USING ERRCODE='P0001'; END IF;
  IF auth.uid() IS NOT NULL THEN RAISE EXCEPTION 'You’re already signed in.' USING ERRCODE='P0001'; END IF;
  SELECT * INTO g FROM guest_gifts WHERE token=p_token FOR UPDATE;
  IF FOUND AND g.claimed_by IS NOT NULL THEN
    RETURN jsonb_build_object('claimed',true);
  END IF;
  IF FOUND AND g.expires_at>NOW() THEN
    RETURN g.share||jsonb_build_object('expiresAt',g.expires_at);
  END IF;
  ip:=btrim(split_part(COALESCE(current_setting('request.headers',true)::json->>'x-forwarded-for',''),',',1));
  client:=md5('guest-gift:'||ip);
  IF ip<>'' AND (SELECT count(*) FROM guest_gifts WHERE client_key=client AND created_at>NOW()-INTERVAL '1 day')>=5 THEN
    RAISE EXCEPTION 'Too many gifts from this network today. Try again tomorrow.' USING ERRCODE='P0001';
  END IF;
  IF (SELECT count(*) FROM guest_gifts WHERE created_at>NOW()-INTERVAL '1 hour')>=300 THEN
    RAISE EXCEPTION 'Gifts are busy right now. Try again soon.' USING ERRCODE='P0001';
  END IF;
  -- Old unclaimed draws are of no use to anyone.
  DELETE FROM guest_gifts WHERE claimed_by IS NULL AND expires_at<NOW()-INTERVAL '30 days';
  <<draw>>
  LOOP
    WITH pool AS MATERIALIZED (
      SELECT p.team_id AS id,p.sport,p.price FROM gift_pool_teams() p WHERE p.price>=floor_price
    )
    SELECT t.id,t.team_abbreviation,t.full_name,t.sport,t.color,t.secondary_color,tp.current_price,
      (SELECT count(*) FROM pool) AS pool_size,
      (SELECT jsonb_agg(DISTINCT sport) FROM pool) AS pool_sports,
      (SELECT jsonb_build_object(
        'legendary',count(*) FILTER (WHERE gift_tier(price)='legendary'),
        'elite',count(*) FILTER (WHERE gift_tier(price)='elite'),
        'epic',count(*) FILTER (WHERE gift_tier(price)='epic'),
        'rare',count(*) FILTER (WHERE gift_tier(price)='rare'),
        'common',count(*) FILTER (WHERE gift_tier(price)='common')) FROM pool) AS pool_tiers
    INTO pick
    FROM teams t JOIN team_prices tp ON tp.team_id=t.id JOIN pool ON pool.id=t.id
    ORDER BY random() LIMIT 1;
    EXIT draw WHEN FOUND OR floor_price=0.5;
    floor_price:=0.5;
  END LOOP;
  IF NOT FOUND THEN RAISE EXCEPTION 'No team is in the draw right now. Try again later.' USING ERRCODE='P0001'; END IF;
  snapshot:=jsonb_build_object('teamId',pick.id,'ticker',pick.team_abbreviation,'teamName',pick.full_name,
    'league',pick.sport,'color',pick.color,'secondary',pick.secondary_color,'quantity',1,
    'price',pick.current_price,'value',pick.current_price,'pool',pick.pool_size,'sports',pick.pool_sports,
    'minPrice',floor_price,'tiers',pick.pool_tiers,'luck',1,'guaranteed',false);
  IF g.token IS NOT NULL THEN
    UPDATE guest_gifts SET team_id=pick.id,share=snapshot,client_key=client,created_at=NOW(),expires_at=NOW()+INTERVAL '7 days'
    WHERE token=p_token RETURNING * INTO g;
  ELSE
    INSERT INTO guest_gifts(token,team_id,share,client_key,expires_at)
    VALUES(p_token,pick.id,snapshot,client,NOW()+INTERVAL '7 days') RETURNING * INTO g;
  END IF;
  RETURN g.share||jsonb_build_object('expiresAt',g.expires_at);
END;
$$;
REVOKE ALL ON FUNCTION public.draw_guest_gift(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.draw_guest_gift(UUID) TO anon,authenticated;

-- Status: granted | claimed (already, by you) | missing | expired | taken |
-- existing (account older than the draw) | used (account already has one).
CREATE OR REPLACE FUNCTION public.claim_guest_gift(p_token UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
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
  SELECT tp.current_price>=0.5 AND ss.is_active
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
$$;
REVOKE ALL ON FUNCTION public.claim_guest_gift(UUID) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.claim_guest_gift(UUID) TO authenticated;

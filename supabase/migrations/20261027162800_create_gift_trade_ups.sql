-- Backlog #20: trade up. Five gifted shares of one tier (by current price)
-- go back for one gift drawn uniformly from the next tier up, revealed on the
-- reel. Only shares that came from opened gifts and are still held qualify,
-- so coins can never buy an opening. Everything happens under the player
-- lock in one transaction: if no team of the next tier is in the draw, the
-- whole trade-up rolls back and nothing is removed.
--
-- Inputs are recorded per team in game_trade_up_inputs so a gifted share is
-- only ever traded once. Removed shares are written to the ledger as EXPIRY
-- ("Shares retired") at zero coins with zero cost basis and zero realized
-- P&L: like every game reward, the swap stays out of investing P&L.

ALTER TABLE public.game_rewards DROP CONSTRAINT game_rewards_kind_check;
ALTER TABLE public.game_rewards ADD CONSTRAINT game_rewards_kind_check
  CHECK (kind IN ('daily','challenge','badge','milestone','season','referral','tradeup'));
ALTER TABLE public.game_rewards DROP CONSTRAINT game_rewards_share_valid;
ALTER TABLE public.game_rewards ADD CONSTRAINT game_rewards_share_valid CHECK (
  (share IS NULL AND share_value IS NULL) OR
  (share IS NOT NULL AND share_value IS NOT NULL AND kind IN ('daily','challenge','badge','referral','tradeup') AND amount=0
    AND share_value>=0.5 AND jsonb_typeof(share)='object'
    AND share ?& ARRAY['teamId','ticker','teamName','league','color','secondary','quantity','value']
    AND (share->>'quantity')::int>=1 AND (share->>'value')::numeric=share_value)
);

CREATE TABLE public.game_trade_up_inputs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  trade_up_key TEXT NOT NULL,
  team_id UUID NOT NULL REFERENCES public.teams(id),
  tier TEXT NOT NULL CHECK (tier IN ('common','rare','epic','elite')),
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 5),
  price NUMERIC NOT NULL CHECK (price>=0),
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id,trade_up_key,team_id)
);
CREATE INDEX idx_game_trade_up_inputs_user_team ON public.game_trade_up_inputs(user_id,team_id);
CREATE INDEX idx_game_trade_up_inputs_team ON public.game_trade_up_inputs(team_id);
CREATE INDEX idx_game_trade_up_inputs_transaction ON public.game_trade_up_inputs(transaction_id);
ALTER TABLE public.game_trade_up_inputs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players can view their own trade-ups" ON public.game_trade_up_inputs
  FOR SELECT TO authenticated USING (user_id=auth.uid());
REVOKE ALL ON public.game_trade_up_inputs FROM anon,authenticated;
GRANT SELECT ON public.game_trade_up_inputs TO authenticated;

-- Teams a gift can be drawn from right now: worth 0.50 SC or more, not
-- locked mid-game, in an active sport with a game within 7 days and no
-- season payout in flight.
CREATE OR REPLACE FUNCTION public.gift_pool_teams()
RETURNS TABLE(team_id UUID,sport sport,price NUMERIC)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT t.id,t.sport,tp.current_price FROM teams t JOIN team_prices tp ON tp.team_id=t.id
    JOIN sport_settings ss ON ss.sport=t.sport AND ss.is_active
  WHERE NOT t.is_locked AND tp.current_price>=0.5
    AND NOT EXISTS(SELECT 1 FROM season_payouts sp WHERE sp.sport=t.sport AND sp.status='PENDING')
    AND EXISTS(SELECT 1 FROM games g WHERE g.sport_title=t.sport::text
      AND g.commence_time BETWEEN NOW()-INTERVAL '7 days' AND NOW()+INTERVAL '7 days')
$$;
REVOKE ALL ON FUNCTION public.gift_pool_teams() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.gift_next_tier(p_tier TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path=public AS $$
  SELECT CASE p_tier WHEN 'common' THEN 'rare' WHEN 'rare' THEN 'epic'
    WHEN 'epic' THEN 'elite' WHEN 'elite' THEN 'legendary' END
$$;

-- Gifted shares a player can trade up, per team: shares from opened gifts,
-- minus shares already traded in, capped by what they still hold. Tier is
-- the team's current price. Locked teams, teams under 0.50 SC and sports
-- with a payout in flight don't qualify.
CREATE OR REPLACE FUNCTION public.gift_trade_up_shares(p_user UUID)
RETURNS TABLE(team_id UUID,tier TEXT,price NUMERIC,available INTEGER)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT h.team_id,gift_tier(tp.current_price),tp.current_price,
    LEAST(h.quantity,COALESCE(g.q,0)-COALESCE(c.q,0))::int
  FROM holdings h
  JOIN teams t ON t.id=h.team_id
  JOIN team_prices tp ON tp.team_id=h.team_id
  LEFT JOIN (SELECT (share->>'teamId')::uuid AS team_id,sum((share->>'quantity')::int) AS q
    FROM game_rewards WHERE user_id=p_user AND share IS NOT NULL AND seen_at IS NOT NULL GROUP BY 1) g ON g.team_id=h.team_id
  LEFT JOIN (SELECT i.team_id,sum(i.quantity) AS q FROM game_trade_up_inputs i WHERE i.user_id=p_user GROUP BY 1) c ON c.team_id=h.team_id
  WHERE h.user_id=p_user AND NOT t.is_locked AND tp.current_price>=0.5
    AND NOT EXISTS(SELECT 1 FROM season_payouts sp WHERE sp.sport=t.sport AND sp.status='PENDING')
    AND LEAST(h.quantity,COALESCE(g.q,0)-COALESCE(c.q,0))>0
$$;
REVOKE ALL ON FUNCTION public.gift_trade_up_shares(UUID) FROM PUBLIC,anon,authenticated;

DROP FUNCTION public.grant_share_opening(UUID,TEXT,TEXT,TEXT,INTEGER);
CREATE FUNCTION public.grant_share_opening(p_user UUID,p_key TEXT,p_kind TEXT,p_name TEXT,p_quantity INTEGER DEFAULT 1,p_tier TEXT DEFAULT NULL)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE gift RECORD; reward_id UUID; tx UUID; balance_now NUMERIC; snapshot JSONB; floor_price NUMERIC:=0.5;
  gifts INTEGER; misses INTEGER; luck INTEGER; guaranteed BOOLEAN:=false;
BEGIN
  -- Callers cannot race a trade or another grant.
  SELECT balance INTO balance_now FROM users WHERE id=p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found.'; END IF;
  IF p_quantity<1 THEN RAISE EXCEPTION 'A gift needs at least one share.'; END IF;
  IF EXISTS(SELECT 1 FROM game_rewards WHERE user_id=p_user AND key=p_key) THEN RETURN false; END IF;
  -- A player's first three gifts come from Epic-or-better teams. After that,
  -- the 5th gift in a row without Epic+ is guaranteed Epic+ (bad-luck
  -- protection). `luck` counts this gift: 1 means this one is guaranteed.
  -- A trade-up names its tier instead: a uniform draw over that tier only.
  SELECT count(*) INTO gifts FROM game_rewards WHERE user_id=p_user AND share IS NOT NULL;
  IF p_tier IS NOT NULL THEN
    IF p_tier NOT IN ('common','rare','epic','elite','legendary') THEN RAISE EXCEPTION 'Unknown tier.'; END IF;
  ELSIF gifts<3 THEN
    floor_price:=5;
  ELSE
    misses:=gift_luck_misses(p_user);
    luck:=GREATEST(1,5-misses);
    IF luck=1 THEN floor_price:=5; guaranteed:=true; END IF;
  END IF;
  <<draw>>
  LOOP
    WITH pool AS MATERIALIZED (
      SELECT p.team_id AS id,p.sport,p.price AS current_price FROM gift_pool_teams() p
      WHERE p.price>=floor_price AND (p_tier IS NULL OR gift_tier(p.price)=p_tier)
    )
    SELECT t.*,tp.current_price,
      (SELECT count(*) FROM pool) AS pool_size,
      (SELECT jsonb_agg(DISTINCT sport) FROM pool) AS pool_sports,
      (SELECT jsonb_build_object(
        'legendary',count(*) FILTER (WHERE gift_tier(current_price)='legendary'),
        'elite',count(*) FILTER (WHERE gift_tier(current_price)='elite'),
        'epic',count(*) FILTER (WHERE gift_tier(current_price)='epic'),
        'rare',count(*) FILTER (WHERE gift_tier(current_price)='rare'),
        'common',count(*) FILTER (WHERE gift_tier(current_price)='common')) FROM pool) AS pool_tiers
    INTO gift
    FROM teams t JOIN team_prices tp ON tp.team_id=t.id
    WHERE t.id IN (SELECT id FROM pool) AND NOT t.is_locked AND tp.current_price>=floor_price
      AND (p_tier IS NULL OR gift_tier(tp.current_price)=p_tier)
    ORDER BY random() LIMIT 1 FOR SHARE OF t,tp;
    EXIT draw WHEN FOUND OR floor_price=0.5;
    floor_price:=0.5;
  END LOOP;
  IF NOT FOUND THEN RETURN false; END IF;
  snapshot:=jsonb_build_object('teamId',gift.id,'ticker',gift.team_abbreviation,
    'teamName',gift.full_name,'league',gift.sport,'color',gift.color,
    'secondary',gift.secondary_color,'quantity',p_quantity,'price',gift.current_price,
    'value',gift.current_price*p_quantity,
    'pool',gift.pool_size,'sports',gift.pool_sports,'minPrice',floor_price,
    'tiers',gift.pool_tiers,'luck',luck,'guaranteed',guaranteed AND floor_price=5);
  -- Daily and invite gifts land straight in the inbox; challenge and badge
  -- gifts wait on their chip until the player claims them. clock_timestamp
  -- keeps gifts granted in one sync in the order they were drawn.
  INSERT INTO game_rewards(user_id,key,kind,name,amount,detail,share_value,share,claimed_at,created_at)
  VALUES(p_user,p_key,p_kind,p_name,0,
    CASE WHEN p_quantity=1 THEN 'One free share of '||gift.full_name
      ELSE p_quantity||' free shares of '||gift.full_name END||' were added to your portfolio.',
    gift.current_price*p_quantity,snapshot,
    CASE WHEN p_kind IN ('daily','referral','tradeup') THEN NOW() END,clock_timestamp())
  ON CONFLICT(user_id,key) DO NOTHING RETURNING id INTO reward_id;
  IF reward_id IS NULL THEN RETURN false; END IF;
  INSERT INTO holdings(user_id,team_id,sport,quantity,average_cost,total_cost)
  VALUES(p_user,gift.id,gift.sport,p_quantity,gift.current_price,gift.current_price*p_quantity)
  ON CONFLICT(user_id,team_id) DO UPDATE SET
    quantity=holdings.quantity+EXCLUDED.quantity,
    total_cost=holdings.total_cost+EXCLUDED.total_cost,
    average_cost=round((holdings.total_cost+EXCLUDED.total_cost)/(holdings.quantity+EXCLUDED.quantity),2),
    last_updated_at=NOW();
  -- A zero-coin BONUS records the asset without pretending it was a paid trade.
  INSERT INTO transactions(user_id,type,team_id,quantity,price_per_share,amount,balance_after,fee,description,status)
  VALUES(p_user,'BONUS',gift.id,p_quantity,gift.current_price,0,balance_now,0,
    CASE WHEN p_kind='daily' THEN 'Daily free share' WHEN p_kind='referral' THEN 'Invite bonus'
      ELSE 'Game reward: '||p_name END
      ||': '||p_quantity||CASE WHEN p_quantity=1 THEN ' share of ' ELSE ' shares of ' END
      ||gift.full_name||' at '||format_sc(gift.current_price),'COMPLETED')
  RETURNING id INTO tx;
  UPDATE game_rewards SET transaction_id=tx WHERE id=reward_id;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.grant_share_opening(UUID,TEXT,TEXT,TEXT,INTEGER,TEXT) FROM PUBLIC,anon,authenticated;


-- What the player can trade up, per tier: gifted shares available and the
-- size of the next tier's draw (each team in it is 1 in `pool`).
CREATE OR REPLACE FUNCTION public.get_trade_up_options()
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.'; END IF;
  RETURN (SELECT jsonb_agg(jsonb_build_object('tier',x.tier,'next',gift_next_tier(x.tier),
      'available',COALESCE((SELECT sum(s.available) FROM gift_trade_up_shares(uid) s WHERE s.tier=x.tier),0),
      'pool',(SELECT count(*) FROM gift_pool_teams() p WHERE gift_tier(p.price)=gift_next_tier(x.tier)))
    ORDER BY x.n)
    FROM (VALUES (1,'common'),(2,'rare'),(3,'epic'),(4,'elite')) x(n,tier));
END;
$$;
REVOKE ALL ON FUNCTION public.get_trade_up_options() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_trade_up_options() TO authenticated;

-- Trades five gifted shares of p_tier (cheapest first) for one gift from the
-- next tier. Returns the new gift's reward id so the app can reveal it.
CREATE OR REPLACE FUNCTION public.trade_up_gifts(p_tier TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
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
    INSERT INTO transactions(user_id,type,team_id,quantity,price_per_share,amount,balance_after,fee,description,status,cost_basis,realized_pnl)
    VALUES(uid,'EXPIRY',r.team_id,take,r.price,0,balance_now,0,
      'Trade-up: '||take||CASE WHEN take=1 THEN ' share of ' ELSE ' shares of ' END||team_name||' traded for '
        ||CASE WHEN nxt IN ('epic','elite') THEN 'an ' ELSE 'a ' END||initcap(nxt)||' gift','COMPLETED',0,0)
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
$$;
REVOKE ALL ON FUNCTION public.trade_up_gifts(TEXT) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.trade_up_gifts(TEXT) TO authenticated;

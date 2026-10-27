-- Backlog #17: disclose the odds by tier before a gift is opened. The share
-- snapshot now carries `tiers`, the number of teams of each rarity in the
-- exact pool the gift was drawn from, so the reveal can show the live split
-- ("Legendary 4% · Elite 4% · Epic 26% …"). Every team in the pool has the
-- same chance, so a tier's odds are its count over `pool`.
--
-- Tier floors mirror packages/brand/src/rarity.ts (scripts test the match):
-- Legendary 20, Elite 10, Epic 5, Rare 2, Common 0 Sporty Coins.

CREATE OR REPLACE FUNCTION public.gift_tier(p_price NUMERIC)
RETURNS TEXT LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path=public AS $$
  SELECT CASE WHEN p_price>=20 THEN 'legendary' WHEN p_price>=10 THEN 'elite'
    WHEN p_price>=5 THEN 'epic' WHEN p_price>=2 THEN 'rare' ELSE 'common' END
$$;
COMMENT ON FUNCTION public.gift_tier(NUMERIC) IS 'Gift rarity for a share price; thresholds mirror packages/brand/src/rarity.ts.';

CREATE OR REPLACE FUNCTION public.grant_share_opening(p_user UUID,p_key TEXT,p_kind TEXT,p_name TEXT,p_quantity INTEGER DEFAULT 1)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE gift RECORD; reward_id UUID; tx UUID; balance_now NUMERIC; snapshot JSONB; floor_price NUMERIC:=0.5;
BEGIN
  -- Callers cannot race a trade or another grant.
  SELECT balance INTO balance_now FROM users WHERE id=p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found.'; END IF;
  IF p_quantity<1 THEN RAISE EXCEPTION 'A gift needs at least one share.'; END IF;
  IF EXISTS(SELECT 1 FROM game_rewards WHERE user_id=p_user AND key=p_key) THEN RETURN false; END IF;
  -- A player's first three gifts come from Epic-or-better teams.
  IF (SELECT count(*) FROM game_rewards WHERE user_id=p_user AND share IS NOT NULL)<3 THEN
    floor_price:=5;
  END IF;
  <<draw>>
  LOOP
    WITH pool AS MATERIALIZED (
      SELECT t.id,t.sport,tp.current_price FROM teams t JOIN team_prices tp ON tp.team_id=t.id
        JOIN sport_settings ss ON ss.sport=t.sport AND ss.is_active
      WHERE NOT t.is_locked AND tp.current_price>=floor_price
        AND NOT EXISTS(SELECT 1 FROM season_payouts sp WHERE sp.sport=t.sport AND sp.status='PENDING')
        AND EXISTS(SELECT 1 FROM games g WHERE g.sport_title=t.sport::text
          AND g.commence_time BETWEEN NOW()-INTERVAL '7 days' AND NOW()+INTERVAL '7 days')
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
    'tiers',gift.pool_tiers);
  -- Daily and invite gifts land straight in the inbox; challenge and badge
  -- gifts wait on their chip until the player claims them. clock_timestamp
  -- keeps gifts granted in one sync in the order they were drawn.
  INSERT INTO game_rewards(user_id,key,kind,name,amount,detail,share_value,share,claimed_at,created_at)
  VALUES(p_user,p_key,p_kind,p_name,0,
    CASE WHEN p_quantity=1 THEN 'One free share of '||gift.full_name
      ELSE p_quantity||' free shares of '||gift.full_name END||' were added to your portfolio.',
    gift.current_price*p_quantity,snapshot,
    CASE WHEN p_kind IN ('daily','referral') THEN NOW() END,clock_timestamp())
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

REVOKE ALL ON FUNCTION public.grant_share_opening(UUID,TEXT,TEXT,TEXT,INTEGER) FROM PUBLIC,anon,authenticated;

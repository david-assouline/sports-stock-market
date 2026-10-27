-- A player's first three share gifts draw only from Epic-or-better teams
-- (5 Sporty Coins and up, the Epic floor in packages/brand/src/rarity.ts) so
-- new players open something exciting. The pool itself shrinks, so the
-- snapshot's pool size, sports and new minPrice describe the real draw and
-- "every team has the same chance" stays true. With no Epic team eligible the
-- gift falls back to the normal 0.50 floor.
CREATE OR REPLACE FUNCTION public.grant_share_opening(p_user UUID,p_key TEXT,p_kind TEXT,p_name TEXT,p_quantity INTEGER DEFAULT 1)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE gift RECORD; reward_id UUID; tx UUID; balance_now NUMERIC; snapshot JSONB; floor_price NUMERIC:=0.5;
BEGIN
  -- Callers cannot race a trade or another grant.
  SELECT balance INTO balance_now FROM users WHERE id=p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found.'; END IF;
  IF p_quantity<1 THEN RAISE EXCEPTION 'A gift needs at least one share.'; END IF;
  IF EXISTS(SELECT 1 FROM game_rewards WHERE user_id=p_user AND key=p_key) THEN RETURN false; END IF;
  IF (SELECT count(*) FROM game_rewards WHERE user_id=p_user AND share IS NOT NULL)<3 THEN
    floor_price:=5;
  END IF;
  <<draw>>
  LOOP
    WITH pool AS MATERIALIZED (
      SELECT t.id,t.sport FROM teams t JOIN team_prices tp ON tp.team_id=t.id
        JOIN sport_settings ss ON ss.sport=t.sport AND ss.is_active
      WHERE NOT t.is_locked AND tp.current_price>=floor_price
        AND NOT EXISTS(SELECT 1 FROM season_payouts sp WHERE sp.sport=t.sport AND sp.status='PENDING')
        AND EXISTS(SELECT 1 FROM games g WHERE g.sport_title=t.sport::text
          AND g.commence_time BETWEEN NOW()-INTERVAL '7 days' AND NOW()+INTERVAL '7 days')
    )
    SELECT t.*,tp.current_price,
      (SELECT count(*) FROM pool) AS pool_size,
      (SELECT jsonb_agg(DISTINCT sport) FROM pool) AS pool_sports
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
    'pool',gift.pool_size,'sports',gift.pool_sports,'minPrice',floor_price);
  -- Daily and invite gifts land straight in the inbox; challenge and badge
  -- gifts wait on their chip until the player claims them.
  INSERT INTO game_rewards(user_id,key,kind,name,amount,detail,share_value,share,claimed_at)
  VALUES(p_user,p_key,p_kind,p_name,0,
    CASE WHEN p_quantity=1 THEN 'One free share of '||gift.full_name
      ELSE p_quantity||' free shares of '||gift.full_name END||' were added to your portfolio.',
    gift.current_price*p_quantity,snapshot,
    CASE WHEN p_kind IN ('daily','referral') THEN NOW() END)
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

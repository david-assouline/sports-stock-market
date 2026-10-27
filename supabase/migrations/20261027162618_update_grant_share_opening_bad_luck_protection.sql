-- Backlog #19: bad-luck protection. After a player's three Epic-first gifts,
-- the 5th gift in a row without an Epic-or-better team is drawn only from
-- Epic+ teams (falling back to the normal pool if none is eligible). The
-- counter is derived from the player's own gift history, so it needs no new
-- state and can't drift: every gift drawn by grant_share_opening counts,
-- except trade-up gifts (their tier is chosen, not drawn by luck).
--
-- The share snapshot gains `luck` (gifts until the guarantee, counting this
-- one; null for the first three) and `guaranteed`. get_game_layer gains
-- `luck` for the next gift, shown as a small meter.

-- Gifts since the last Epic+ draw, not counting the first three.
CREATE OR REPLACE FUNCTION public.gift_luck_misses(p_user UUID)
RETURNS INTEGER LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  WITH g AS (
    SELECT kind,
      COALESCE((share->>'price')::numeric,share_value/GREATEST(1,(share->>'quantity')::int)) AS price,
      row_number() OVER (ORDER BY created_at,key) AS n
    FROM game_rewards WHERE user_id=p_user AND share IS NOT NULL
  )
  SELECT count(*)::int FROM g
  WHERE n>3 AND kind<>'tradeup'
    AND n>COALESCE((SELECT max(n) FROM g WHERE price>=5 AND kind<>'tradeup'),0)
$$;
REVOKE ALL ON FUNCTION public.gift_luck_misses(UUID) FROM PUBLIC,anon,authenticated;

-- Gifts until an Epic+ one is guaranteed, counting the next gift (1 = next).
CREATE OR REPLACE FUNCTION public.gift_luck(p_user UUID)
RETURNS INTEGER LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT CASE WHEN (SELECT count(*) FROM game_rewards WHERE user_id=p_user AND share IS NOT NULL)<3 THEN 1
    ELSE GREATEST(1,5-gift_luck_misses(p_user)) END
$$;
REVOKE ALL ON FUNCTION public.gift_luck(UUID) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.grant_share_opening(p_user UUID,p_key TEXT,p_kind TEXT,p_name TEXT,p_quantity INTEGER DEFAULT 1)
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
  SELECT count(*) INTO gifts FROM game_rewards WHERE user_id=p_user AND share IS NOT NULL;
  IF gifts<3 THEN
    floor_price:=5;
  ELSE
    misses:=gift_luck_misses(p_user);
    luck:=GREATEST(1,5-misses);
    IF luck=1 THEN floor_price:=5; guaranteed:=true; END IF;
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
    'tiers',gift.pool_tiers,'luck',luck,'guaranteed',guaranteed AND floor_price=5);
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

-- The streak stays alive through days its freezes can still cover. `freezes`
-- is what's left after covering days already missed; `repair` is set while a
-- broken streak can still come back.
CREATE OR REPLACE FUNCTION public.get_game_layer()
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid(); s game_states%ROWTYPE; today DATE; w DATE; missed INTEGER; alive BOOLEAN;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in to see your progress.'; END IF;
  SELECT * INTO s FROM game_states WHERE user_id=uid;
  IF NOT FOUND THEN RETURN NULL; END IF;
  today:=(NOW() AT TIME ZONE s.timezone)::date;
  w:=date_trunc('week',NOW() AT TIME ZONE s.timezone)::date;
  missed:=GREATEST(0,today-COALESCE(s.last_open_date,today)-1);
  alive:=s.last_open_date IS NOT NULL AND s.last_open_date>=today-1-s.freezes;
  RETURN jsonb_build_object('timezone',s.timezone,'day',today,'week',w,
    'resets_at',(w+7)::timestamp AT TIME ZONE s.timezone,
    'day_ends_at',(today+1)::timestamp AT TIME ZONE s.timezone,
    'day_seconds_remaining',ceil(EXTRACT(EPOCH FROM ((today+1)::timestamp AT TIME ZONE s.timezone)-NOW())),
    'streak',CASE WHEN alive THEN s.streak ELSE 0 END,'best_streak',s.best_streak,
    'opened_today',s.last_open_date=today,
    -- At risk: missing today would break it (no freeze left to cover today).
    'at_risk',alive AND s.last_open_date<today AND s.streak>0 AND missed>=s.freezes,
    'freezes',CASE WHEN alive THEN s.freezes-missed ELSE 0 END,
    'repair',CASE WHEN s.repair_streak IS NOT NULL AND s.repair_day=today
        THEN jsonb_build_object('streak',s.repair_streak,'due','tomorrow')
      WHEN s.repair_streak IS NOT NULL AND s.repair_day=today-1 AND s.last_open_date=today-1
        THEN jsonb_build_object('streak',s.repair_streak,'due','today') END,
    'luck',gift_luck(uid),
    'earned',COALESCE((SELECT sum(amount+COALESCE(share_value,0)) FROM game_rewards WHERE user_id=uid),0),
    'gift_count',(SELECT count(*) FROM game_rewards WHERE user_id=uid AND seen_at IS NULL AND share IS NOT NULL AND claimed_at IS NOT NULL),
    'challenges',COALESCE((SELECT jsonb_agg(jsonb_build_object('key',c.key,'name',c.name,'detail',c.detail,'target',c.target,'reward',c.reward,'openings',c.openings,
      'progress',COALESCE(p.progress,0),'completed',p.completed_at IS NOT NULL,
      'rewarded',EXISTS(SELECT 1 FROM game_rewards r WHERE r.user_id=uid AND r.key='challenge:'||w||':'||c.key)) ORDER BY c.position)
      FROM game_challenges c LEFT JOIN game_progress p ON p.user_id=uid AND p.week=w AND p.challenge_key=c.key),'[]'::jsonb),
    'badges',COALESCE((SELECT jsonb_agg(jsonb_build_object('key',b.key,'name',b.name,'detail',b.detail,'reward',b.reward,'openings',b.openings,'earned_at',e.earned_at) ORDER BY b.position)
      FROM game_badges b LEFT JOIN game_earned_badges e ON e.user_id=uid AND e.badge_key=b.key),'[]'::jsonb),
    'events',COALESCE((SELECT jsonb_agg(x.event ORDER BY x.created_at,x.key) FROM (
      (SELECT created_at,key,jsonb_build_object('id',id,'key',key,'kind',kind,'name',name,'amount',amount,'detail',detail) event
       FROM game_rewards WHERE user_id=uid AND seen_at IS NULL AND share IS NULL ORDER BY created_at,key LIMIT 20)
      UNION ALL
      (SELECT created_at,key,jsonb_build_object('id',id,'key',key,'kind',kind,'name',name,'amount',amount,'detail',detail,'share',share,'claimed',claimed_at IS NOT NULL) event
       FROM game_rewards WHERE user_id=uid AND seen_at IS NULL AND share IS NOT NULL ORDER BY created_at,key LIMIT 50)) x),'[]'::jsonb));
END;
$$;

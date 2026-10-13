-- Challenge and badge gifts now have a claim step: the earned chip shows the
-- gifts, tapping it moves them into the Home gift inbox, and the inbox opens
-- them one by one. claimed_at marks a gift as in the inbox. The share itself
-- is still granted when the reward is earned, so nothing is lost if a player
-- never claims.
ALTER TABLE public.game_rewards ADD COLUMN claimed_at TIMESTAMPTZ;
-- Gifts already waiting were shown as ready to open, so they start claimed.
UPDATE public.game_rewards SET claimed_at=created_at WHERE share IS NOT NULL AND seen_at IS NULL;

CREATE OR REPLACE FUNCTION public.grant_share_opening(p_user UUID,p_key TEXT,p_kind TEXT,p_name TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE gift RECORD; reward_id UUID; tx UUID; balance_now NUMERIC; snapshot JSONB;
BEGIN
  -- Callers cannot race a trade or another grant.
  SELECT balance INTO balance_now FROM users WHERE id=p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found.'; END IF;
  IF EXISTS(SELECT 1 FROM game_rewards WHERE user_id=p_user AND key=p_key) THEN RETURN false; END IF;
  WITH pool AS MATERIALIZED (
    SELECT t.id,t.sport FROM teams t JOIN team_prices tp ON tp.team_id=t.id
      JOIN sport_settings ss ON ss.sport=t.sport AND ss.is_active
    WHERE NOT t.is_locked AND tp.current_price>=0.5
      AND NOT EXISTS(SELECT 1 FROM season_payouts sp WHERE sp.sport=t.sport AND sp.status='PENDING')
      AND EXISTS(SELECT 1 FROM games g WHERE g.sport_title=t.sport::text
        AND g.commence_time BETWEEN NOW()-INTERVAL '7 days' AND NOW()+INTERVAL '7 days')
  )
  SELECT t.*,tp.current_price,
    (SELECT count(*) FROM pool) AS pool_size,
    (SELECT jsonb_agg(DISTINCT sport) FROM pool) AS pool_sports
  INTO gift
  FROM teams t JOIN team_prices tp ON tp.team_id=t.id
  WHERE t.id IN (SELECT id FROM pool) AND NOT t.is_locked AND tp.current_price>=0.5
  ORDER BY random() LIMIT 1 FOR SHARE OF t,tp;
  IF NOT FOUND THEN RETURN false; END IF;
  snapshot:=jsonb_build_object('teamId',gift.id,'ticker',gift.team_abbreviation,
    'teamName',gift.full_name,'league',gift.sport,'color',gift.color,
    'secondary',gift.secondary_color,'quantity',1,'value',gift.current_price,
    'pool',gift.pool_size,'sports',gift.pool_sports);
  -- The daily share lands straight in the inbox; challenge and badge gifts
  -- wait on their chip until the player claims them.
  INSERT INTO game_rewards(user_id,key,kind,name,amount,detail,share_value,share,claimed_at)
  VALUES(p_user,p_key,p_kind,p_name,0,
    'One free share of '||gift.full_name||' was added to your portfolio.',gift.current_price,snapshot,
    CASE WHEN p_kind='daily' THEN NOW() END)
  ON CONFLICT(user_id,key) DO NOTHING RETURNING id INTO reward_id;
  IF reward_id IS NULL THEN RETURN false; END IF;
  INSERT INTO holdings(user_id,team_id,sport,quantity,average_cost,total_cost)
  VALUES(p_user,gift.id,gift.sport,1,gift.current_price,gift.current_price)
  ON CONFLICT(user_id,team_id) DO UPDATE SET
    quantity=holdings.quantity+1,
    total_cost=holdings.total_cost+EXCLUDED.total_cost,
    average_cost=round((holdings.total_cost+EXCLUDED.total_cost)/(holdings.quantity+1),2),
    last_updated_at=NOW();
  -- A zero-coin BONUS records the asset without pretending it was a paid trade.
  INSERT INTO transactions(user_id,type,team_id,quantity,price_per_share,amount,balance_after,fee,description,status)
  VALUES(p_user,'BONUS',gift.id,1,gift.current_price,0,balance_now,0,
    CASE WHEN p_kind='daily' THEN 'Daily free share' ELSE 'Game reward: '||p_name END
      ||': 1 share of '||gift.full_name||' at '||format_sc(gift.current_price),'COMPLETED')
  RETURNING id INTO tx;
  UPDATE game_rewards SET transaction_id=tx WHERE id=reward_id;
  RETURN true;
END;
$$;

-- Moves one reward's unclaimed gifts (its key, plus ':2'… for extra
-- openings) into the inbox. Returns how many moved.
CREATE FUNCTION public.claim_game_gifts(p_key TEXT)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE moved INTEGER;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first.'; END IF;
  UPDATE game_rewards SET claimed_at=NOW()
  WHERE user_id=auth.uid() AND claimed_at IS NULL AND share IS NOT NULL
    AND (key=p_key OR left(key,length(p_key)+1)=p_key||':');
  GET DIAGNOSTICS moved=ROW_COUNT;
  RETURN moved;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_game_gifts(TEXT) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.claim_game_gifts(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_game_layer()
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid(); s game_states%ROWTYPE; today DATE; w DATE;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in to see your progress.'; END IF;
  SELECT * INTO s FROM game_states WHERE user_id=uid;
  IF NOT FOUND THEN RETURN NULL; END IF;
  today:=(NOW() AT TIME ZONE s.timezone)::date;
  w:=date_trunc('week',NOW() AT TIME ZONE s.timezone)::date;
  RETURN jsonb_build_object('timezone',s.timezone,'day',today,'week',w,
    'resets_at',(w+7)::timestamp AT TIME ZONE s.timezone,
    'day_ends_at',(today+1)::timestamp AT TIME ZONE s.timezone,
    'day_seconds_remaining',ceil(EXTRACT(EPOCH FROM ((today+1)::timestamp AT TIME ZONE s.timezone)-NOW())),
    'streak',CASE WHEN s.last_open_date>=today-1 THEN s.streak ELSE 0 END,'best_streak',s.best_streak,
    'opened_today',s.last_open_date=today,'at_risk',s.last_open_date=today-1 AND s.streak>0,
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

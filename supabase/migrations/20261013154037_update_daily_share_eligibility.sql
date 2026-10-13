-- The daily share now draws from every team worth 0.50 SC or more in a sport
-- that is in season, instead of the 3..7 SC band. The app reveals it with a
-- spinning reel, so the snapshot also records the pool size (shown to the
-- player as the odds) and which sports were in the draw (to fill the reel).
--
-- "In season" = the sport is switched on in sport_settings AND has a game
-- starting within 7 days either side of now. Seven days covers weekly football
-- and the all-star breaks without counting a sport whose next game is months out.
ALTER TABLE public.game_rewards DROP CONSTRAINT game_rewards_share_valid;
ALTER TABLE public.game_rewards ADD CONSTRAINT game_rewards_share_valid CHECK (
  (share IS NULL AND share_value IS NULL) OR
  (share IS NOT NULL AND share_value IS NOT NULL AND kind='daily' AND amount=0
    AND share_value>=0.5 AND jsonb_typeof(share)='object'
    AND share ?& ARRAY['teamId','ticker','teamName','league','color','secondary','quantity','value']
    AND share->>'quantity'='1' AND (share->>'value')::numeric=share_value)
);

CREATE OR REPLACE FUNCTION public.award_daily_share(p_user UUID,p_day DATE)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE gift RECORD; reward_id UUID; tx UUID; balance_now NUMERIC; snapshot JSONB;
BEGIN
  -- Also guard the helper itself; callers cannot race a trade or another gift.
  SELECT balance INTO balance_now FROM users WHERE id=p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found.'; END IF;
  IF EXISTS(SELECT 1 FROM game_rewards WHERE user_id=p_user AND key='daily:'||p_day) THEN RETURN; END IF;
  -- Equal probability across every eligible team. Locked teams (mid-game) and
  -- sports awaiting a season payout stay out, as they cannot be traded.
  -- Hold the picked rows through the grant so repricing cannot change the award.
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
  IF NOT FOUND THEN
    PERFORM award_game_reward(p_user,'daily:'||p_day,'daily','Daily visit',5,'You opened the app today.');
    RETURN;
  END IF;
  snapshot:=jsonb_build_object('teamId',gift.id,'ticker',gift.team_abbreviation,
    'teamName',gift.full_name,'league',gift.sport,'color',gift.color,
    'secondary',gift.secondary_color,'quantity',1,'value',gift.current_price,
    'pool',gift.pool_size,'sports',gift.pool_sports);
  INSERT INTO game_rewards(user_id,key,kind,name,amount,detail,share_value,share)
  VALUES(p_user,'daily:'||p_day,'daily','Today’s free share',0,
    'One free share of '||gift.full_name||' was added to your portfolio.',gift.current_price,snapshot)
  ON CONFLICT(user_id,key) DO NOTHING RETURNING id INTO reward_id;
  IF reward_id IS NULL THEN RETURN; END IF;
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
    'Daily free share: 1 share of '||gift.full_name||' at '||format_sc(gift.current_price),'COMPLETED')
  RETURNING id INTO tx;
  UPDATE game_rewards SET transaction_id=tx WHERE id=reward_id;
END;
$$;
REVOKE ALL ON FUNCTION public.award_daily_share(UUID,DATE) FROM PUBLIC,anon,authenticated;

-- The 7-day window lookup filters on sport and start time together.
CREATE INDEX IF NOT EXISTS idx_games_sport_title_commence_time ON public.games(sport_title,commence_time);

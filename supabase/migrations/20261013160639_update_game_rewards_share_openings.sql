-- Weekly challenges and badges (including the streak badges) now pay share
-- openings instead of coins: 1 per challenge, 2 per badge. Each opening is a
-- random eligible team, picked and granted by the server like the daily share,
-- then revealed in the app with the reel. The coin reward stays as the
-- fallback when no team is eligible.
ALTER TABLE public.game_challenges ADD COLUMN openings SMALLINT NOT NULL DEFAULT 1 CHECK (openings BETWEEN 0 AND 5);
ALTER TABLE public.game_badges ADD COLUMN openings SMALLINT NOT NULL DEFAULT 2 CHECK (openings BETWEEN 0 AND 5);

ALTER TABLE public.game_rewards DROP CONSTRAINT game_rewards_share_valid;
ALTER TABLE public.game_rewards ADD CONSTRAINT game_rewards_share_valid CHECK (
  (share IS NULL AND share_value IS NULL) OR
  (share IS NOT NULL AND share_value IS NOT NULL AND kind IN ('daily','challenge','badge') AND amount=0
    AND share_value>=0.5 AND jsonb_typeof(share)='object'
    AND share ?& ARRAY['teamId','ticker','teamName','league','color','secondary','quantity','value']
    AND share->>'quantity'='1' AND (share->>'value')::numeric=share_value)
);

-- One share of a random eligible team, recorded as an unseen reward under
-- p_key. Returns false when the key already exists or no team is eligible.
-- Eligible = worth 0.50 SC or more, not locked mid-game, in a sport that is
-- switched on, has no pending season payout and has a game within 7 days.
CREATE FUNCTION public.grant_share_opening(p_user UUID,p_key TEXT,p_kind TEXT,p_name TEXT)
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
  INSERT INTO game_rewards(user_id,key,kind,name,amount,detail,share_value,share)
  VALUES(p_user,p_key,p_kind,p_name,0,
    'One free share of '||gift.full_name||' was added to your portfolio.',gift.current_price,snapshot)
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
REVOKE ALL ON FUNCTION public.grant_share_opening(UUID,TEXT,TEXT,TEXT) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.award_daily_share(p_user UUID,p_day DATE)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT grant_share_opening(p_user,'daily:'||p_day,'daily','Today’s free share') THEN
    -- No-op when today's reward exists; coins only when no team is eligible.
    PERFORM award_game_reward(p_user,'daily:'||p_day,'daily','Daily visit',5,'You opened the app today.');
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.award_daily_share(UUID,DATE) FROM PUBLIC,anon,authenticated;

-- First opening uses the reward's original key so the "already rewarded"
-- checks keep working; extra openings get ':2', ':3'… suffixes.
CREATE FUNCTION public.award_share_openings(p_user UUID,p_key TEXT,p_kind TEXT,p_name TEXT,p_openings INTEGER,p_coins INTEGER,p_detail TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF p_openings<1 OR NOT grant_share_opening(p_user,p_key,p_kind,p_name) THEN
    PERFORM award_game_reward(p_user,p_key,p_kind,p_name,p_coins,p_detail);
    RETURN;
  END IF;
  FOR i IN 2..p_openings LOOP
    PERFORM grant_share_opening(p_user,p_key||':'||i,p_kind,p_name);
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.award_share_openings(UUID,TEXT,TEXT,TEXT,INTEGER,INTEGER,TEXT) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.sync_game_layer(p_timezone TEXT DEFAULT 'UTC',p_record_open BOOLEAN DEFAULT false)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid(); s game_states%ROWTYPE; today DATE; visit DATE; row RECORD; tv NUMERIC;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in to earn rewards.'; END IF;
  PERFORM 1 FROM users WHERE id=uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found.'; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=p_timezone) THEN RAISE EXCEPTION 'Choose a valid timezone.'; END IF;
  INSERT INTO game_states(user_id,timezone) VALUES(uid,p_timezone) ON CONFLICT DO NOTHING;
  SELECT * INTO s FROM game_states WHERE user_id=uid FOR UPDATE;
  today:=(NOW() AT TIME ZONE s.timezone)::date;
  IF p_record_open THEN
    INSERT INTO game_visits(user_id,day) VALUES(uid,today) ON CONFLICT DO NOTHING RETURNING day INTO visit;
    IF visit IS NOT NULL THEN
      UPDATE game_states SET streak=CASE WHEN last_open_date=today-1 THEN streak+1 ELSE 1 END,
        best_streak=GREATEST(best_streak,CASE WHEN last_open_date=today-1 THEN streak+1 ELSE 1 END),last_open_date=today WHERE user_id=uid;
      PERFORM award_daily_share(uid,today);
    END IF;
  END IF;
  PERFORM track_game_progress(uid);
  -- Completed weeks remain claimable. No cron or end-of-week login required.
  FOR row IN SELECT p.week,c.* FROM game_progress p JOIN game_challenges c ON c.key=p.challenge_key WHERE p.user_id=uid AND p.completed_at IS NOT NULL
    AND NOT EXISTS(SELECT 1 FROM game_rewards r WHERE r.user_id=uid AND r.key='challenge:'||p.week||':'||c.key) LOOP
    PERFORM award_share_openings(uid,'challenge:'||row.week||':'||row.key,'challenge',row.name,row.openings,row.reward,row.detail);
  END LOOP;
  FOR row IN SELECT b.* FROM game_earned_badges e JOIN game_badges b ON b.key=e.badge_key WHERE e.user_id=uid AND NOT EXISTS(SELECT 1 FROM game_rewards r WHERE r.user_id=uid AND r.key='badge:'||b.key) LOOP
    PERFORM award_share_openings(uid,'badge:'||row.key,'badge',row.name,row.openings,row.reward,row.detail);
  END LOOP;
  FOR row IN SELECT t.id,t.quantity,t.amount,team.full_name FROM transactions t JOIN teams team ON team.id=t.team_id
    WHERE t.user_id=uid AND t.status='COMPLETED' AND t.type IN ('CHAMPIONSHIP','SEASON_PAYOUT') AND t.amount>0 AND t.created_at>=s.created_at
    AND NOT EXISTS(SELECT 1 FROM game_rewards r WHERE r.user_id=uid AND r.key='season:'||t.id) LOOP
    PERFORM award_game_reward(uid,'season:'||row.id,'season','Season payout',0,row.quantity||' shares of '||row.full_name||' returned '||format_sc(row.amount)||'.');
  END LOOP;
  SELECT u.balance+COALESCE((SELECT sum(h.quantity*tp.current_price) FROM holdings h JOIN team_prices tp ON tp.team_id=h.team_id WHERE h.user_id=uid),0) INTO tv FROM users u WHERE u.id=uid;
  IF tv>s.peak_value AND s.last_open_date IS NOT NULL THEN
    PERFORM award_game_reward(uid,'peak:'||round(tv,2),'milestone','New portfolio high',0,'Your portfolio reached '||format_sc(tv)||'.');
  END IF;
  UPDATE game_states SET peak_value=GREATEST(peak_value,tv) WHERE user_id=uid;
  RETURN get_game_layer();
END;
$$;

-- Challenges and badges also report how many openings they pay.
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
    'challenges',COALESCE((SELECT jsonb_agg(jsonb_build_object('key',c.key,'name',c.name,'detail',c.detail,'target',c.target,'reward',c.reward,'openings',c.openings,
      'progress',COALESCE(p.progress,0),'completed',p.completed_at IS NOT NULL,
      'rewarded',EXISTS(SELECT 1 FROM game_rewards r WHERE r.user_id=uid AND r.key='challenge:'||w||':'||c.key)) ORDER BY c.position)
      FROM game_challenges c LEFT JOIN game_progress p ON p.user_id=uid AND p.week=w AND p.challenge_key=c.key),'[]'::jsonb),
    'badges',COALESCE((SELECT jsonb_agg(jsonb_build_object('key',b.key,'name',b.name,'detail',b.detail,'reward',b.reward,'openings',b.openings,'earned_at',e.earned_at) ORDER BY b.position)
      FROM game_badges b LEFT JOIN game_earned_badges e ON e.user_id=uid AND e.badge_key=b.key),'[]'::jsonb),
    'events',COALESCE((SELECT jsonb_agg(x.event ORDER BY x.created_at,x.key) FROM
      (SELECT created_at,key,jsonb_build_object('id',id,'kind',kind,'name',name,'amount',amount,'detail',detail) || CASE WHEN share IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('share',share) END event
       FROM game_rewards WHERE user_id=uid AND seen_at IS NULL ORDER BY created_at,key LIMIT 20) x),'[]'::jsonb));
END;
$$;

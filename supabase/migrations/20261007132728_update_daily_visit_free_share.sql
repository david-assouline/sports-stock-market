-- Daily gifts use the existing server calendar, user lock and unique daily key.
-- Snapshots keep unseen reveals stable even after prices or team branding change.
ALTER TABLE public.game_rewards
  ADD COLUMN share_value NUMERIC(12,2),
  ADD COLUMN share JSONB,
  ADD CONSTRAINT game_rewards_share_valid CHECK (
    (share IS NULL AND share_value IS NULL) OR
    (share IS NOT NULL AND share_value IS NOT NULL AND kind='daily' AND amount=0
      AND share_value BETWEEN 3 AND 7 AND jsonb_typeof(share)='object'
      AND share ?& ARRAY['teamId','ticker','teamName','league','color','secondary','quantity','value']
      AND share->>'quantity'='1' AND (share->>'value')::numeric=share_value)
  );
-- Existing owner-only RLS and user/key + unseen indexes cover the new columns.

CREATE FUNCTION public.award_daily_share(p_user UUID,p_day DATE)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE gift RECORD; reward_id UUID; tx UUID; balance_now NUMERIC; snapshot JSONB;
BEGIN
  -- Also guard the helper itself; callers cannot race a trade or another gift.
  SELECT balance INTO balance_now FROM users WHERE id=p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found.'; END IF;
  IF EXISTS(SELECT 1 FROM game_rewards WHERE user_id=p_user AND key='daily:'||p_day) THEN RETURN; END IF;
  -- Equal probability across currently tradable teams, inclusive 3..7 range.
  -- Hold these rows through the grant so repricing/locking cannot change the award.
  SELECT t.*,tp.current_price INTO gift
  FROM teams t JOIN team_prices tp ON tp.team_id=t.id
    JOIN sport_settings ss ON ss.sport=t.sport AND ss.is_active
  WHERE NOT t.is_locked AND tp.current_price BETWEEN 3 AND 7
    AND NOT EXISTS(SELECT 1 FROM season_payouts sp WHERE sp.sport=t.sport AND sp.status='PENDING')
  ORDER BY random() LIMIT 1 FOR SHARE OF t,tp,ss;
  IF NOT FOUND THEN
    PERFORM award_game_reward(p_user,'daily:'||p_day,'daily','Daily visit',5,'You opened the app today.');
    RETURN;
  END IF;
  snapshot:=jsonb_build_object('teamId',gift.id,'ticker',gift.team_abbreviation,
    'teamName',gift.full_name,'league',gift.sport,'color',gift.color,
    'secondary',gift.secondary_color,'quantity',1,'value',gift.current_price);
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
  -- No balance/deposit changes, first-trade marker or trade-progress trigger.
  INSERT INTO transactions(user_id,type,team_id,quantity,price_per_share,amount,balance_after,fee,description,status)
  VALUES(p_user,'BONUS',gift.id,1,gift.current_price,0,balance_now,0,
    'Daily free share: 1 share of '||gift.full_name||' at '||format_sc(gift.current_price),'COMPLETED')
  RETURNING id INTO tx;
  UPDATE game_rewards SET transaction_id=tx WHERE id=reward_id;
END;
$$;
REVOKE ALL ON FUNCTION public.award_daily_share(UUID,DATE) FROM PUBLIC,anon,authenticated;

-- Only reconcile unpaid rewards; foreground sync cost should not grow with claimed history.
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
    PERFORM award_game_reward(uid,'challenge:'||row.week||':'||row.key,'challenge',row.name,row.reward,row.detail);
  END LOOP;
  FOR row IN SELECT b.* FROM game_earned_badges e JOIN game_badges b ON b.key=e.badge_key WHERE e.user_id=uid AND NOT EXISTS(SELECT 1 FROM game_rewards r WHERE r.user_id=uid AND r.key='badge:'||b.key) LOOP
    PERFORM award_game_reward(uid,'badge:'||row.key,'badge',row.name,row.reward,row.detail);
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

-- Reset scheduling uses a server-provided duration, independent of the device clock.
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
    'challenges',COALESCE((SELECT jsonb_agg(jsonb_build_object('key',c.key,'name',c.name,'detail',c.detail,'target',c.target,'reward',c.reward,
      'progress',COALESCE(p.progress,0),'completed',p.completed_at IS NOT NULL,
      'rewarded',EXISTS(SELECT 1 FROM game_rewards r WHERE r.user_id=uid AND r.key='challenge:'||w||':'||c.key)) ORDER BY c.position)
      FROM game_challenges c LEFT JOIN game_progress p ON p.user_id=uid AND p.week=w AND p.challenge_key=c.key),'[]'::jsonb),
    'badges',COALESCE((SELECT jsonb_agg(jsonb_build_object('key',b.key,'name',b.name,'detail',b.detail,'reward',b.reward,'earned_at',e.earned_at) ORDER BY b.position)
      FROM game_badges b LEFT JOIN game_earned_badges e ON e.user_id=uid AND e.badge_key=b.key),'[]'::jsonb),
    'events',COALESCE((SELECT jsonb_agg(x.event ORDER BY x.created_at) FROM
      (SELECT created_at,jsonb_build_object('id',id,'kind',kind,'name',name,'amount',amount,'detail',detail) || CASE WHEN share IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('share',share) END event
       FROM game_rewards WHERE user_id=uid AND seen_at IS NULL ORDER BY created_at,id LIMIT 20) x),'[]'::jsonb));
END;
$$;

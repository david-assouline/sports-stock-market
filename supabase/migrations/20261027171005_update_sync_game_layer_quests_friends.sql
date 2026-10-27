-- Wires daily quests (#14), the featured matchup (#14) and friend picks (#22)
-- into the game sync and its payload.
--   sync: stores today's featured game before the daily draw, refreshes the
--     quests (assign, mark, complete, grant due bonus gifts and monthly
--     badges) and offers today's friend pick.
--   payload: quests, quest_badges, featured and friend_pick.

CREATE OR REPLACE FUNCTION public.sync_game_layer(p_timezone TEXT DEFAULT 'UTC',p_record_open BOOLEAN DEFAULT false)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid(); s game_states%ROWTYPE; today DATE; visit DATE; row RECORD; tv NUMERIC; step RECORD;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in to earn rewards.'; END IF;
  PERFORM 1 FROM users WHERE id=uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found.'; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=p_timezone) THEN RAISE EXCEPTION 'Choose a valid timezone.'; END IF;
  INSERT INTO game_states(user_id,timezone) VALUES(uid,p_timezone) ON CONFLICT DO NOTHING;
  SELECT * INTO s FROM game_states WHERE user_id=uid FOR UPDATE;
  today:=(NOW() AT TIME ZONE s.timezone)::date;
  -- Stores today's featured game before the daily draw and the payload read it.
  PERFORM game_featured(today);
  IF p_record_open THEN
    INSERT INTO game_visits(user_id,day) VALUES(uid,today) ON CONFLICT DO NOTHING RETURNING day INTO visit;
    IF visit IS NOT NULL THEN
      SELECT * INTO step FROM game_streak_step(s.last_open_date,today,s.streak,s.freezes,s.repair_streak,s.repair_day);
      UPDATE game_states SET streak=step.streak,best_streak=GREATEST(best_streak,step.streak),
        freezes=step.freezes,repair_streak=step.repair_streak,repair_day=step.repair_day,last_open_date=today
      WHERE user_id=uid;
      IF step.freezes_used>0 AND step.streak>1 THEN
        PERFORM award_game_reward(uid,'freeze:'||today,'milestone','Streak saved',0,
          CASE WHEN step.freezes_used=1 THEN 'A freeze covered the day you missed.'
            ELSE 'Freezes covered the '||step.freezes_used||' days you missed.' END);
      END IF;
      IF step.restored THEN
        PERFORM award_game_reward(uid,'restore:'||today,'milestone','Streak restored',0,
          'Your '||step.streak||'-day streak is back.');
      END IF;
      PERFORM award_daily_share(uid,today,CASE WHEN step.streak%7=0 THEN 2 ELSE 1 END,step.streak);
    END IF;
  END IF;
  PERFORM track_game_progress(uid);
  PERFORM game_quest_refresh(uid);
  PERFORM offer_friend_pick(uid);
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

CREATE OR REPLACE FUNCTION public.get_game_layer()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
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
    'quests',(SELECT jsonb_build_object('day',q.day,
        'items',(SELECT jsonb_agg(jsonb_build_object('key',k.key,'name',k.name,'done',k.key=ANY(q.done))
          ORDER BY array_position(q.quests,k.key)) FROM game_quests k WHERE k.key=ANY(q.quests)),
        'completed',q.completed_at IS NOT NULL,
        'unlocks_at',q.unlocks_at,
        'unlock_seconds',CASE WHEN q.unlocks_at>NOW() THEN ceil(EXTRACT(EPOCH FROM q.unlocks_at-NOW()))::int ELSE 0 END,
        'rewarded',EXISTS(SELECT 1 FROM game_rewards r WHERE r.user_id=uid AND r.key='quest:'||q.day),
        'month_sets',(SELECT count(*) FROM game_quest_days d WHERE d.user_id=uid AND d.completed_at IS NOT NULL
          AND d.day>=date_trunc('month',today::timestamp)::date AND d.day<=today),
        'month_target',20)
      FROM game_quest_days q WHERE q.user_id=uid AND q.day=today),
    'quest_badges',COALESCE((SELECT jsonb_agg(to_char(month,'YYYY-MM') ORDER BY month) FROM game_quest_badges WHERE user_id=uid),'[]'::jsonb),
    'featured',(SELECT jsonb_build_object('home',h.team_name,'away',a.team_name,'homeId',f.home_team_id,'awayId',f.away_team_id,
        'kickoff',f.kickoff,'weight',f.weight)
      FROM game_featured_days f JOIN teams h ON h.id=f.home_team_id JOIN teams a ON a.id=f.away_team_id WHERE f.day=today),
    'friend_pick',friend_pick_offer(uid),
    'events',COALESCE((SELECT jsonb_agg(x.event ORDER BY x.created_at,x.key) FROM (
      (SELECT created_at,key,jsonb_build_object('id',id,'key',key,'kind',kind,'name',name,'amount',amount,'detail',detail) event
       FROM game_rewards WHERE user_id=uid AND seen_at IS NULL AND share IS NULL ORDER BY created_at,key LIMIT 20)
      UNION ALL
      (SELECT created_at,key,jsonb_build_object('id',id,'key',key,'kind',kind,'name',name,'amount',amount,'detail',detail,'share',share,'claimed',claimed_at IS NOT NULL) event
       FROM game_rewards WHERE user_id=uid AND seen_at IS NULL AND share IS NOT NULL ORDER BY created_at,key LIMIT 50)) x),'[]'::jsonb));
END;
$$;

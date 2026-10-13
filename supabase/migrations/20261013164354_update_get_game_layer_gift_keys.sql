-- Unopened share rewards are now gifts the player opens on demand (from the
-- Home gift icon or the earned chip), not a pop-up. Events carry their reward
-- key so the app can tie gifts to a challenge or badge, gifts get their own
-- larger page so coin notices cannot crowd them out, and gift_count is the
-- exact number waiting for the Home badge.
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
    'gift_count',(SELECT count(*) FROM game_rewards WHERE user_id=uid AND seen_at IS NULL AND share IS NOT NULL),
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
      (SELECT created_at,key,jsonb_build_object('id',id,'key',key,'kind',kind,'name',name,'amount',amount,'detail',detail,'share',share) event
       FROM game_rewards WHERE user_id=uid AND seen_at IS NULL AND share IS NOT NULL ORDER BY created_at,key LIMIT 50)) x),'[]'::jsonb));
END;
$$;

-- Backlog #21: streak freezes, repair and a day-7 bonus. All of it runs in
-- the game sync under the player lock, on server dates; the device clock
-- cannot mint a freeze or a bonus.
--
-- Freezes: every 7th day of a streak earns one (hold at most 2). A missed day
-- spends one automatically; the streak carries on from where it was.
-- Repair: when a streak of 7+ breaks (more missed days than freezes), opening
-- on the day it broke and again the next day restores it (old streak + 2).
-- Missing either day ends the repair.
-- Bonus: every 7th day of a streak (7, 14, 21…) the daily gift is 2 shares.

ALTER TABLE public.game_states
  ADD COLUMN freezes SMALLINT NOT NULL DEFAULT 0 CHECK (freezes BETWEEN 0 AND 2),
  ADD COLUMN repair_streak INTEGER CHECK (repair_streak >= 7),
  ADD COLUMN repair_day DATE,
  ADD CONSTRAINT game_states_repair_valid CHECK ((repair_streak IS NULL) = (repair_day IS NULL));
COMMENT ON COLUMN public.game_states.freezes IS 'Streak freezes held (0-2); one is spent per missed day.';
COMMENT ON COLUMN public.game_states.repair_streak IS 'A broken 7+ streak that opening on the day after repair_day restores.';
COMMENT ON COLUMN public.game_states.repair_day IS 'The comeback day that started the repair; opening on the next day restores repair_streak.';

-- Pure streak rules, so they can be checked with a plain SELECT.
-- p_last: last open day before this visit; p_today: the visit's local day.
CREATE OR REPLACE FUNCTION public.game_streak_step(p_last DATE,p_today DATE,p_streak INTEGER,p_freezes INTEGER,
  p_repair_streak INTEGER,p_repair_day DATE,
  OUT streak INTEGER,OUT freezes INTEGER,OUT repair_streak INTEGER,OUT repair_day DATE,
  OUT freezes_used INTEGER,OUT restored BOOLEAN)
LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE SET search_path=public AS $$
DECLARE gap INTEGER; prev INTEGER:=0; have INTEGER:=LEAST(2,GREATEST(0,COALESCE(p_freezes,0)));
BEGIN
  freezes:=have; freezes_used:=0; restored:=false; repair_streak:=NULL; repair_day:=NULL;
  IF p_last IS NULL THEN
    streak:=1;
  ELSIF p_last>=p_today THEN
    -- Not a new day: nothing changes.
    streak:=p_streak; repair_streak:=p_repair_streak; repair_day:=p_repair_day; RETURN;
  ELSE
    gap:=p_today-p_last-1;
    IF gap=0 AND p_repair_streak IS NOT NULL AND p_repair_day=p_last THEN
      -- Second day in a row after the break: the old streak is back.
      prev:=p_repair_streak; streak:=p_repair_streak+2; restored:=true;
    ELSIF gap=0 THEN
      prev:=p_streak; streak:=p_streak+1;
    ELSIF gap<=have THEN
      prev:=p_streak; streak:=p_streak+1; freezes:=have-gap; freezes_used:=gap;
    ELSE
      -- Freezes covered what they could, then the streak broke.
      streak:=1; freezes:=0; freezes_used:=have;
      IF p_streak>=7 AND gap=have+1 THEN
        repair_streak:=p_streak; repair_day:=p_today;
      END IF;
    END IF;
  END IF;
  -- One freeze for every 7th day reached, up to two held.
  freezes:=LEAST(2,freezes+GREATEST(0,streak/7-prev/7));
END;
$$;

-- The daily gift, doubled on every 7th day of a streak.
DROP FUNCTION public.award_daily_share(UUID,DATE);
CREATE FUNCTION public.award_daily_share(p_user UUID,p_day DATE,p_quantity INTEGER DEFAULT 1,p_streak INTEGER DEFAULT NULL)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT grant_share_opening(p_user,'daily:'||p_day,'daily',
    CASE WHEN p_quantity>1 THEN 'Day '||p_streak||': double share' ELSE 'Today’s free share' END,p_quantity) THEN
    -- No-op when today's reward exists; coins only when no team is eligible.
    PERFORM award_game_reward(p_user,'daily:'||p_day,'daily','Daily visit',5*p_quantity,'You opened the app today.');
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.award_daily_share(UUID,DATE,INTEGER,INTEGER) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.sync_game_layer(p_timezone TEXT DEFAULT 'UTC',p_record_open BOOLEAN DEFAULT false)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid(); s game_states%ROWTYPE; today DATE; visit DATE; row RECORD; tv NUMERIC; step RECORD;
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

-- A server-owned game calendar, participation progress and exactly-once rewards.
CREATE TABLE public.game_states (
  user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  timezone TEXT NOT NULL,
  last_open_date DATE,
  streak INTEGER NOT NULL DEFAULT 0 CHECK (streak>=0),
  best_streak INTEGER NOT NULL DEFAULT 0 CHECK (best_streak>=0),
  peak_value NUMERIC NOT NULL DEFAULT 1000,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE public.game_visits (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY(user_id,day)
);
CREATE TABLE public.game_challenges (
  key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  detail TEXT NOT NULL,
  target INTEGER NOT NULL CHECK(target>0),
  reward INTEGER NOT NULL CHECK(reward>=0),
  position INTEGER NOT NULL
);
INSERT INTO public.game_challenges VALUES
  ('three-days','Show up','Open the app on 3 different days this week.',3,25,1),
  ('trade','Make your move','Make a buy or sell this week.',1,25,2),
  ('two-sports','Widen your field','Hold teams across 2 sports this week.',2,25,3);
CREATE TABLE public.game_progress (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  week DATE NOT NULL,
  challenge_key TEXT NOT NULL REFERENCES public.game_challenges(key),
  progress INTEGER NOT NULL DEFAULT 0 CHECK(progress>=0),
  completed_at TIMESTAMPTZ,
  PRIMARY KEY(user_id,week,challenge_key)
);
CREATE TABLE public.game_badges (
  key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  detail TEXT NOT NULL,
  reward INTEGER NOT NULL CHECK(reward>=0),
  position INTEGER NOT NULL
);
INSERT INTO public.game_badges VALUES
  ('first-trade','First trade','Make your first buy or sell.',50,1),
  ('streak-7','Seven-day streak','Open the app 7 days in a row.',50,2),
  ('streak-30','Thirty-day streak','Open the app 30 days in a row.',50,3),
  ('diamond-hands','Diamond hands','Keep a team position for 7 days.',50,4),
  ('four-sports','Across the field','Hold teams across all 4 supported sports.',50,5),
  ('called-it','Called it','Receive a championship payout.',50,6);
CREATE TABLE public.game_earned_badges (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  badge_key TEXT NOT NULL REFERENCES public.game_badges(key),
  earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY(user_id,badge_key)
);
CREATE TABLE public.game_rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('daily','challenge','badge','milestone','season')),
  name TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK(amount>=0),
  detail TEXT NOT NULL,
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  seen_at TIMESTAMPTZ,
  UNIQUE(user_id,key)
);
CREATE INDEX game_rewards_unseen ON public.game_rewards(user_id,created_at) WHERE seen_at IS NULL;
CREATE INDEX game_progress_completed ON public.game_progress(user_id,week) WHERE completed_at IS NOT NULL;
-- Visits, earned badges and progress are public gameplay; rewards/calendar owner-only.
ALTER TABLE public.game_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_earned_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_rewards ENABLE ROW LEVEL SECURITY;
CREATE POLICY game_states_read ON public.game_states FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE POLICY game_visits_read ON public.game_visits FOR SELECT TO authenticated USING(true);
CREATE POLICY game_challenges_read ON public.game_challenges FOR SELECT TO authenticated USING(true);
CREATE POLICY game_progress_read ON public.game_progress FOR SELECT TO authenticated USING(true);
CREATE POLICY game_badges_read ON public.game_badges FOR SELECT TO authenticated USING(true);
CREATE POLICY game_earned_read ON public.game_earned_badges FOR SELECT TO authenticated USING(true);
CREATE POLICY game_rewards_read ON public.game_rewards FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE TRIGGER game_states_updated BEFORE UPDATE ON public.game_states FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Internal helpers never accept client-supplied dates, rewards or progress.
CREATE FUNCTION public.track_game_progress(p_user UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s game_states%ROWTYPE; w DATE; visits INTEGER; trades INTEGER; sports INTEGER;
BEGIN
  SELECT * INTO s FROM game_states WHERE user_id=p_user;
  IF NOT FOUND THEN RETURN; END IF;
  w:=date_trunc('week',NOW() AT TIME ZONE s.timezone)::date;
  SELECT count(*) INTO visits FROM game_visits WHERE user_id=p_user AND day>=w AND day<w+7;
  SELECT count(*) INTO trades FROM transactions WHERE user_id=p_user AND type IN ('BUY','SELL') AND status='COMPLETED'
    AND created_at>=w::timestamp AT TIME ZONE s.timezone AND created_at<(w+7)::timestamp AT TIME ZONE s.timezone;
  SELECT count(DISTINCT sport) INTO sports FROM holdings WHERE user_id=p_user AND quantity>0;
  INSERT INTO game_progress(user_id,week,challenge_key,progress,completed_at)
  SELECT p_user,w,c.key,LEAST(c.target,x.value),CASE WHEN x.value>=c.target THEN NOW() END
  FROM game_challenges c JOIN (VALUES('three-days',visits),('trade',trades),('two-sports',sports)) x(key,value) ON x.key=c.key
  ON CONFLICT(user_id,week,challenge_key) DO UPDATE SET
    progress=GREATEST(game_progress.progress,EXCLUDED.progress),
    completed_at=COALESCE(game_progress.completed_at,EXCLUDED.completed_at);
  INSERT INTO game_earned_badges(user_id,badge_key)
  SELECT p_user,b.key FROM game_badges b WHERE
    (b.key='first-trade' AND EXISTS(SELECT 1 FROM transactions WHERE user_id=p_user AND type IN ('BUY','SELL') AND status='COMPLETED')) OR
    (b.key='streak-7' AND s.best_streak>=7) OR (b.key='streak-30' AND s.best_streak>=30) OR
    (b.key='diamond-hands' AND EXISTS(SELECT 1 FROM holdings WHERE user_id=p_user AND quantity>0 AND first_purchased_at<=NOW()-INTERVAL '7 days')) OR
    (b.key='four-sports' AND sports>=4) OR
    (b.key='called-it' AND EXISTS(SELECT 1 FROM transactions WHERE user_id=p_user AND status='COMPLETED' AND amount>0 AND type IN ('CHAMPIONSHIP','SEASON_PAYOUT')))
  ON CONFLICT DO NOTHING;
END;
$$;
CREATE FUNCTION public.track_game_trade()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  PERFORM track_game_progress(NEW.user_id);
  RETURN NEW;
END;
$$;
CREATE TRIGGER game_trade_progress AFTER INSERT ON public.transactions FOR EACH ROW
  WHEN (NEW.type IN ('BUY','SELL','CHAMPIONSHIP','SEASON_PAYOUT') AND NEW.status='COMPLETED')
  EXECUTE FUNCTION public.track_game_trade();

-- Caller holds the user lock. Unique key guarantees retry/concurrent-call safety.
-- Money is credited outside trade/settlement triggers so those RPCs cannot overwrite it.
CREATE FUNCTION public.award_game_reward(p_user UUID,p_key TEXT,p_kind TEXT,p_name TEXT,p_amount INTEGER,p_detail TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE reward_id UUID; tx UUID; balance_now NUMERIC;
BEGIN
  INSERT INTO game_rewards(user_id,key,kind,name,amount,detail)
  VALUES(p_user,p_key,p_kind,p_name,p_amount,p_detail)
  ON CONFLICT(user_id,key) DO NOTHING RETURNING id INTO reward_id;
  IF reward_id IS NULL OR p_amount=0 THEN RETURN; END IF;
  UPDATE users SET balance=balance+p_amount WHERE id=p_user RETURNING balance INTO balance_now;
  INSERT INTO transactions(user_id,type,amount,balance_after,description,status)
  VALUES(p_user,'BONUS',p_amount,balance_now,'Game reward: '||p_name||' (+'||format_sc(p_amount)||')','COMPLETED') RETURNING id INTO tx;
  UPDATE game_rewards SET transaction_id=tx WHERE id=reward_id;
END;
$$;

CREATE FUNCTION public.get_game_layer()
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
    'streak',CASE WHEN s.last_open_date>=today-1 THEN s.streak ELSE 0 END,'best_streak',s.best_streak,
    'opened_today',s.last_open_date=today,'at_risk',s.last_open_date=today-1 AND s.streak>0,
    'earned',COALESCE((SELECT sum(amount) FROM game_rewards WHERE user_id=uid),0),
    'challenges',COALESCE((SELECT jsonb_agg(jsonb_build_object('key',c.key,'name',c.name,'detail',c.detail,'target',c.target,'reward',c.reward,
      'progress',COALESCE(p.progress,0),'completed',p.completed_at IS NOT NULL,
      'rewarded',EXISTS(SELECT 1 FROM game_rewards r WHERE r.user_id=uid AND r.key='challenge:'||w||':'||c.key)) ORDER BY c.position)
      FROM game_challenges c LEFT JOIN game_progress p ON p.user_id=uid AND p.week=w AND p.challenge_key=c.key),'[]'::jsonb),
    'badges',COALESCE((SELECT jsonb_agg(jsonb_build_object('key',b.key,'name',b.name,'detail',b.detail,'reward',b.reward,'earned_at',e.earned_at) ORDER BY b.position)
      FROM game_badges b LEFT JOIN game_earned_badges e ON e.user_id=uid AND e.badge_key=b.key),'[]'::jsonb),
    'events',COALESCE((SELECT jsonb_agg(x.event ORDER BY x.created_at) FROM
      (SELECT created_at,jsonb_build_object('id',id,'kind',kind,'name',name,'amount',amount,'detail',detail) event
       FROM game_rewards WHERE user_id=uid AND seen_at IS NULL ORDER BY created_at,id LIMIT 20) x),'[]'::jsonb));
END;
$$;

CREATE FUNCTION public.sync_game_layer(p_timezone TEXT DEFAULT 'UTC',p_record_open BOOLEAN DEFAULT false)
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
      PERFORM award_game_reward(uid,'daily:'||today,'daily','Daily visit',5,'You opened the app today.');
    END IF;
  END IF;
  PERFORM track_game_progress(uid);
  -- Completed weeks remain claimable. No cron or end-of-week login required.
  FOR row IN SELECT p.week,c.* FROM game_progress p JOIN game_challenges c ON c.key=p.challenge_key WHERE p.user_id=uid AND p.completed_at IS NOT NULL LOOP
    PERFORM award_game_reward(uid,'challenge:'||row.week||':'||row.key,'challenge',row.name,row.reward,row.detail);
  END LOOP;
  FOR row IN SELECT b.* FROM game_earned_badges e JOIN game_badges b ON b.key=e.badge_key WHERE e.user_id=uid LOOP
    PERFORM award_game_reward(uid,'badge:'||row.key,'badge',row.name,row.reward,row.detail);
  END LOOP;
  FOR row IN SELECT t.id,t.quantity,t.amount,team.full_name FROM transactions t JOIN teams team ON team.id=t.team_id
    WHERE t.user_id=uid AND t.status='COMPLETED' AND t.type IN ('CHAMPIONSHIP','SEASON_PAYOUT') AND t.amount>0 AND t.created_at>=s.created_at LOOP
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
CREATE FUNCTION public.ack_game_events(p_ids UUID[])
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first.'; END IF;
  IF cardinality(p_ids)>20 THEN RAISE EXCEPTION 'Too many events.'; END IF;
  UPDATE game_rewards SET seen_at=NOW() WHERE user_id=auth.uid() AND id=ANY(p_ids) AND seen_at IS NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.track_game_progress(UUID),public.track_game_trade(),public.award_game_reward(UUID,TEXT,TEXT,TEXT,INTEGER,TEXT) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.get_game_layer(),public.sync_game_layer(TEXT,BOOLEAN),public.ack_game_events(UUID[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_game_layer(),public.sync_game_layer(TEXT,BOOLEAN),public.ack_game_events(UUID[]) TO authenticated;

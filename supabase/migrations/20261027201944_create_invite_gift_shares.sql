-- A gifted share on an invite link.
--
-- From the Invite screen a player can add one of their sendable gifted
-- shares (same rules as sending to a friend) to their invite code. The share
-- leaves their holdings as a zero-coin EXPIRY, like a send, and is held here.
-- One pending share per player. After 14 days, or when taken back, it goes
-- back into their holdings at its old cost with a zero-coin BONUS.
--
-- The first account created after the hold that redeems the code gets it as
-- a 'sent' gift (no reel, can't be sent on or traded up), in addition to the
-- invite gift, once. Older accounts redeeming the code leave it pending.
--
-- Expiry is lazy: the Invite screen read, add/take back, a redeem of the code
-- and every game sync settle what's due. No cron.
--
-- A season payout for the team's sport that runs during the hold settles the
-- share like a holding: the champion pays the sender payout_per_share, any
-- other team is retired. It is never returned live or granted afterwards.

CREATE TABLE public.invite_gift_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES public.teams(id),
  price NUMERIC NOT NULL,
  basis NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','claimed','returned','retired')),
  reason TEXT CHECK (reason IN ('claimed','cancelled','expired','season','unavailable')),
  hold_tx UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  settle_tx UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  recipient_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  reward_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW()+INTERVAL '14 days',
  settled_at TIMESTAMPTZ,
  CHECK ((status='pending')=(settled_at IS NULL))
);
-- One pending share per player; one held share per redeemer, ever.
CREATE UNIQUE INDEX invite_gift_shares_one_pending ON public.invite_gift_shares(sender_id) WHERE status='pending';
CREATE UNIQUE INDEX invite_gift_shares_recipient ON public.invite_gift_shares(recipient_id) WHERE recipient_id IS NOT NULL;
CREATE INDEX invite_gift_shares_sender_team ON public.invite_gift_shares(sender_id,team_id);

ALTER TABLE public.invite_gift_shares ENABLE ROW LEVEL SECURITY;
CREATE POLICY invite_gift_shares_read ON public.invite_gift_shares FOR SELECT TO authenticated
  USING (sender_id=auth.uid());
REVOKE ALL ON public.invite_gift_shares FROM anon,authenticated;
GRANT SELECT ON public.invite_gift_shares TO authenticated;

-- Settles a pending share back to its sender. Caller holds the sender lock.
-- Returns the new status, or NULL when it wasn't pending.
CREATE OR REPLACE FUNCTION public.invite_share_settle(p_id UUID,p_reason TEXT)
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE g invite_gift_shares%ROWTYPE; season season_payouts%ROWTYPE; team RECORD; balance_now NUMERIC;
  paid NUMERIC; tx UUID; st TEXT; why TEXT:=p_reason;
BEGIN
  SELECT * INTO g FROM invite_gift_shares WHERE id=p_id AND status='pending' FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT balance INTO balance_now FROM users WHERE id=g.sender_id FOR UPDATE;
  SELECT t.full_name,t.sport,tp.current_price INTO team
  FROM teams t JOIN team_prices tp ON tp.team_id=t.id WHERE t.id=g.team_id;
  SELECT * INTO season FROM season_payouts s
  WHERE s.sport=team.sport AND s.status='COMPLETED' AND s.started_at>g.created_at
  ORDER BY s.started_at LIMIT 1;
  IF FOUND THEN
    -- Settled like a holding. No season_payout_id: that index belongs to the run.
    paid:=CASE WHEN season.champion_team_id=g.team_id THEN season.payout_per_share ELSE 0 END;
    UPDATE users SET balance=balance+paid WHERE id=g.sender_id RETURNING balance INTO balance_now;
    INSERT INTO transactions(user_id,type,team_id,quantity,price_per_share,amount,balance_after,fee,description,status,cost_basis,realized_pnl)
    VALUES(g.sender_id,CASE WHEN paid>0 THEN 'CHAMPIONSHIP' ELSE 'EXPIRY' END::transaction_type,g.team_id,1,paid,paid,
      balance_now,0,'Season settled: 1 share of '||team.full_name||' from your invite','COMPLETED',g.basis,paid-g.basis)
    RETURNING id INTO tx;
    st:='retired'; why:='season';
  ELSE
    INSERT INTO holdings(user_id,team_id,sport,quantity,average_cost,total_cost)
    VALUES(g.sender_id,g.team_id,team.sport,1,g.basis,g.basis)
    ON CONFLICT(user_id,team_id) DO UPDATE SET
      quantity=holdings.quantity+1,
      total_cost=holdings.total_cost+EXCLUDED.total_cost,
      average_cost=round((holdings.total_cost+EXCLUDED.total_cost)/(holdings.quantity+1),2),
      last_updated_at=NOW();
    INSERT INTO transactions(user_id,type,team_id,quantity,price_per_share,amount,balance_after,fee,description,status)
    VALUES(g.sender_id,'BONUS',g.team_id,1,team.current_price,0,balance_now,0,
      'Back from your invite: 1 share of '||team.full_name,'COMPLETED')
    RETURNING id INTO tx;
    st:='returned';
  END IF;
  UPDATE invite_gift_shares SET status=st,reason=why,settle_tx=tx,settled_at=NOW() WHERE id=g.id;
  RETURN st;
END;
$$;
REVOKE ALL ON FUNCTION public.invite_share_settle(UUID,TEXT) FROM PUBLIC,anon,authenticated;

-- Settles the player's pending share when it's past 14 days or its season
-- was paid out. Caller holds the player lock.
CREATE OR REPLACE FUNCTION public.invite_share_expire(p_user UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT g.id FROM invite_gift_shares g JOIN teams t ON t.id=g.team_id
    WHERE g.sender_id=p_user AND g.status='pending'
      AND (g.expires_at<=NOW() OR EXISTS(SELECT 1 FROM season_payouts s
        WHERE s.sport=t.sport AND s.status='COMPLETED' AND s.started_at>g.created_at))
  LOOP
    PERFORM invite_share_settle(r.id,'expired');
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.invite_share_expire(UUID) FROM PUBLIC,anon,authenticated;

-- The Invite screen's view: the held share, or what could be added.
CREATE OR REPLACE FUNCTION public.invite_share_state(p_user UUID)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  WITH held AS (
    SELECT jsonb_build_object('id',g.id,'teamId',t.id,'ticker',t.team_abbreviation,'name',t.team_name,
      'teamName',t.full_name,'league',t.sport,'color',t.color,'secondary',t.secondary_color,
      'price',tp.current_price,'expiresAt',g.expires_at) AS j
    FROM invite_gift_shares g JOIN teams t ON t.id=g.team_id JOIN team_prices tp ON tp.team_id=t.id
    WHERE g.sender_id=p_user AND g.status='pending'
  )
  SELECT jsonb_build_object('held',(SELECT j FROM held),
    'shares',CASE WHEN EXISTS(SELECT 1 FROM held) THEN '[]'::jsonb ELSE COALESCE((
      SELECT jsonb_agg(jsonb_build_object('teamId',t.id,'ticker',t.team_abbreviation,'name',t.team_name,
        'teamName',t.full_name,'league',t.sport,'color',t.color,'secondary',t.secondary_color,
        'price',s.price,'available',s.available) ORDER BY s.price DESC,t.full_name)
      FROM gift_sendable_shares(p_user) s JOIN teams t ON t.id=s.team_id WHERE s.available>0),'[]'::jsonb) END)
$$;
REVOKE ALL ON FUNCTION public.invite_share_state(UUID) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.get_invite_share()
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  PERFORM 1 FROM users WHERE id=uid FOR UPDATE;
  PERFORM invite_share_expire(uid);
  RETURN invite_share_state(uid);
END;
$$;
REVOKE ALL ON FUNCTION public.get_invite_share() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_invite_share() TO authenticated;

CREATE OR REPLACE FUNCTION public.hold_invite_share(p_team UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid(); avail INTEGER; price_now NUMERIC; balance_now NUMERIC; h holdings%ROWTYPE;
  basis NUMERIC; team_name TEXT; tx UUID;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  -- Same lock as trades and sends, before anything is read.
  SELECT balance INTO balance_now FROM users WHERE id=uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found.' USING ERRCODE='P0001'; END IF;
  PERFORM invite_share_expire(uid);
  IF EXISTS(SELECT 1 FROM invite_gift_shares WHERE sender_id=uid AND status='pending') THEN
    RAISE EXCEPTION 'Your invite already has a share.' USING ERRCODE='P0001';
  END IF;
  SELECT available,price INTO avail,price_now FROM gift_sendable_shares(uid) WHERE team_id=p_team;
  IF COALESCE(avail,0)<1 THEN RAISE EXCEPTION 'Pick a share from an opened gift.' USING ERRCODE='P0001'; END IF;
  SELECT full_name INTO team_name FROM teams WHERE id=p_team;
  SELECT * INTO h FROM holdings WHERE user_id=uid AND team_id=p_team FOR UPDATE;
  basis:=round(h.total_cost/h.quantity,2);
  IF h.quantity=1 THEN
    DELETE FROM holdings WHERE id=h.id;
  ELSE
    UPDATE holdings SET quantity=quantity-1,total_cost=GREATEST(0,total_cost-basis),last_updated_at=NOW() WHERE id=h.id;
  END IF;
  INSERT INTO transactions(user_id,type,team_id,quantity,price_per_share,amount,balance_after,fee,description,status,cost_basis,realized_pnl)
  VALUES(uid,'EXPIRY',p_team,1,price_now,0,balance_now,0,'Added 1 share of '||team_name||' to your invite','COMPLETED',0,0)
  RETURNING id INTO tx;
  INSERT INTO invite_gift_shares(sender_id,team_id,price,basis,hold_tx) VALUES(uid,p_team,price_now,basis,tx);
  RETURN invite_share_state(uid);
END;
$$;
REVOKE ALL ON FUNCTION public.hold_invite_share(UUID) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.hold_invite_share(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.cancel_invite_share()
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid(); r RECORD;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  PERFORM 1 FROM users WHERE id=uid FOR UPDATE;
  PERFORM invite_share_expire(uid);
  FOR r IN SELECT id FROM invite_gift_shares WHERE sender_id=uid AND status='pending' LOOP
    PERFORM invite_share_settle(r.id,'cancelled');
  END LOOP;
  RETURN invite_share_state(uid);
END;
$$;
REVOKE ALL ON FUNCTION public.cancel_invite_share() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.cancel_invite_share() TO authenticated;

-- Gives the referrer's held share to a redeemer created after the hold.
-- Caller holds both locks. Returns the gift's share snapshot, or NULL.
CREATE OR REPLACE FUNCTION public.invite_share_claim(p_redeemer UUID,p_referrer UUID,p_joined TIMESTAMPTZ)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE g invite_gift_shares%ROWTYPE; price_now NUMERIC; from_name TEXT; reward UUID;
BEGIN
  PERFORM invite_share_expire(p_referrer);
  SELECT * INTO g FROM invite_gift_shares WHERE sender_id=p_referrer AND status='pending' FOR UPDATE;
  IF NOT FOUND OR p_joined IS NULL OR p_joined<=g.created_at THEN RETURN NULL; END IF;
  IF EXISTS(SELECT 1 FROM invite_gift_shares WHERE recipient_id=p_redeemer) THEN RETURN NULL; END IF;
  SELECT current_price INTO price_now FROM team_prices WHERE team_id=g.team_id;
  -- A gift needs a team worth at least 0.50; otherwise it goes back.
  IF COALESCE(price_now,0)<0.5 THEN
    PERFORM invite_share_settle(g.id,'unavailable');
    RETURN NULL;
  END IF;
  SELECT public_username(username) INTO from_name FROM users WHERE id=p_referrer;
  reward:=gift_insert(p_redeemer,'invite-share:'||g.id,'sent',from_name,1,g.team_id,
    jsonb_build_object('from',from_name,'invite',true));
  IF reward IS NULL THEN RETURN NULL; END IF;
  UPDATE invite_gift_shares SET status='claimed',reason='claimed',recipient_id=p_redeemer,reward_id=reward,
    settle_tx=(SELECT transaction_id FROM game_rewards WHERE id=reward),settled_at=NOW()
  WHERE id=g.id;
  RETURN (SELECT share FROM game_rewards WHERE id=reward);
END;
$$;
REVOKE ALL ON FUNCTION public.invite_share_claim(UUID,UUID,TIMESTAMPTZ) FROM PUBLIC,anon,authenticated;

-- Held and given-away invite shares are no longer sendable or tradeable;
-- a returned one is back in holdings and counts again.
CREATE OR REPLACE FUNCTION public.gift_sendable_shares(p_user UUID)
RETURNS TABLE(team_id UUID,price NUMERIC,available INTEGER)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  WITH g AS (
    SELECT (share->>'teamId')::uuid AS team_id,sum((share->>'quantity')::int) AS q,min(created_at) AS first_at
    FROM game_rewards WHERE user_id=p_user AND share IS NOT NULL AND seen_at IS NOT NULL AND kind<>'sent' GROUP BY 1
  )
  SELECT h.team_id,tp.current_price,
    LEAST(h.quantity,g.q
      -COALESCE((SELECT sum(i.quantity) FROM game_trade_up_inputs i WHERE i.user_id=p_user AND i.team_id=h.team_id),0)
      -COALESCE((SELECT sum(s.quantity) FROM game_share_sends s WHERE s.sender_id=p_user AND s.team_id=h.team_id),0)
      -COALESCE((SELECT count(*) FROM invite_gift_shares v WHERE v.sender_id=p_user AND v.team_id=h.team_id AND v.status<>'returned'),0)
      -COALESCE((SELECT sum(x.quantity) FROM transactions x WHERE x.user_id=p_user AND x.team_id=h.team_id
        AND x.type='SELL' AND x.status='COMPLETED' AND x.created_at>=g.first_at),0))::int
  FROM holdings h
  JOIN g ON g.team_id=h.team_id
  JOIN teams t ON t.id=h.team_id
  JOIN team_prices tp ON tp.team_id=h.team_id
  WHERE h.user_id=p_user AND NOT t.is_locked AND tp.current_price>=0.5
    AND NOT EXISTS(SELECT 1 FROM season_payouts sp WHERE sp.sport=t.sport AND sp.status='PENDING')
$$;
REVOKE ALL ON FUNCTION public.gift_sendable_shares(UUID) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.gift_trade_up_shares(p_user UUID)
RETURNS TABLE(team_id UUID,tier TEXT,price NUMERIC,available INTEGER)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT h.team_id,gift_tier(tp.current_price),tp.current_price,
    LEAST(h.quantity,COALESCE(g.q,0)-COALESCE(c.q,0)-COALESCE(s.q,0)-COALESCE(v.q,0))::int
  FROM holdings h
  JOIN teams t ON t.id=h.team_id
  JOIN team_prices tp ON tp.team_id=h.team_id
  LEFT JOIN (SELECT (share->>'teamId')::uuid AS team_id,sum((share->>'quantity')::int) AS q
    FROM game_rewards WHERE user_id=p_user AND share IS NOT NULL AND seen_at IS NOT NULL AND kind<>'sent' GROUP BY 1) g ON g.team_id=h.team_id
  LEFT JOIN (SELECT i.team_id,sum(i.quantity) AS q FROM game_trade_up_inputs i WHERE i.user_id=p_user GROUP BY 1) c ON c.team_id=h.team_id
  LEFT JOIN (SELECT x.team_id,sum(x.quantity) AS q FROM game_share_sends x WHERE x.sender_id=p_user GROUP BY 1) s ON s.team_id=h.team_id
  LEFT JOIN (SELECT x.team_id,count(*) AS q FROM invite_gift_shares x WHERE x.sender_id=p_user AND x.status<>'returned' GROUP BY 1) v ON v.team_id=h.team_id
  WHERE h.user_id=p_user AND NOT t.is_locked AND tp.current_price>=0.5
    AND NOT EXISTS(SELECT 1 FROM season_payouts sp WHERE sp.sport=t.sport AND sp.status='PENDING')
    AND LEAST(h.quantity,COALESCE(g.q,0)-COALESCE(c.q,0)-COALESCE(s.q,0)-COALESCE(v.q,0))>0
$$;
REVOKE ALL ON FUNCTION public.gift_trade_up_shares(UUID) FROM PUBLIC,anon,authenticated;

-- Redeeming claims the inviter's held share (response adds `invite_share`).
CREATE OR REPLACE FUNCTION public.redeem_referral_code(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me UUID := auth.uid();
  v_code TEXT := upper(btrim(coalesce(p_code, '')));
  v_referrer UUID;
  v_joined TIMESTAMPTZ;
  v_gift BOOLEAN;
  v_share JSONB;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'Sign in to use an invite code.' USING ERRCODE = 'P0001';
  END IF;

  SELECT id INTO v_referrer FROM users WHERE referral_code = v_code;
  IF v_referrer IS NULL THEN
    RAISE EXCEPTION 'That invite code doesn''t exist.' USING ERRCODE = 'P0001';
  END IF;
  IF v_referrer = v_me THEN
    RAISE EXCEPTION 'That''s your own invite code.' USING ERRCODE = 'P0001';
  END IF;

  -- Lock first so two taps can't both pass the "already used" check. Both
  -- players, in id order: the inviter's held share may move.
  PERFORM 1 FROM users WHERE id IN (v_me, v_referrer) ORDER BY id FOR UPDATE;
  SELECT created_at INTO v_joined FROM users WHERE id = v_me FOR UPDATE;
  IF EXISTS (SELECT 1 FROM referrals WHERE referred_id = v_me) THEN
    RAISE EXCEPTION 'You''ve already used an invite code.' USING ERRCODE = 'P0001';
  END IF;
  IF v_joined < NOW() - INTERVAL '14 days' THEN
    RAISE EXCEPTION 'Invite codes work in your first 14 days.' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO referrals (referred_id, referrer_id) VALUES (v_me, v_referrer);
  UPDATE users SET referred_by = v_referrer WHERE id = v_me;
  INSERT INTO follows (follower_id, followee_id)
  VALUES (v_me, v_referrer), (v_referrer, v_me)
  ON CONFLICT DO NOTHING;

  v_gift := grant_referral_friend_gift(v_me, v_referrer);
  -- The inviter's held share, for an account created after the hold.
  v_share := invite_share_claim(v_me, v_referrer, v_joined);

  IF EXISTS (SELECT 1 FROM transactions WHERE user_id = v_me AND type = 'BUY') THEN
    PERFORM complete_referral(v_me);
  END IF;

  RETURN jsonb_build_object(
    'referrer_id', v_referrer,
    'referrer_username', (SELECT public_username(username) FROM users WHERE id = v_referrer),
    'status', (SELECT status FROM referrals WHERE referred_id = v_me),
    'gift', v_gift,
    'invite_share', v_share
  );
END;
$$;
REVOKE ALL ON FUNCTION public.redeem_referral_code(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_referral_code(TEXT) TO authenticated;

-- The game sync settles a held share that's due.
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
  -- A held invite share that's past 14 days (or its season) goes back.
  PERFORM invite_share_expire(uid);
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
REVOKE ALL ON FUNCTION public.sync_game_layer(TEXT,BOOLEAN) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sync_game_layer(TEXT,BOOLEAN) TO authenticated;

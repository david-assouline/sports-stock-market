-- Backlog #22: friend streaks, friend picks and sending a share.
--
-- Friend streaks: two players who follow each other can share a streak (at
-- most 5 each). A day counts when both opened the app that day, each on
-- their own game calendar (game_visits, which only the server writes). The
-- length is computed from visits, so there is nothing to tick, repair or
-- cron: it's the run of shared days ending today or yesterday, counted from
-- the day the pair started. Unfollowing (or blocking, which unfollows) ends it.
--
-- Friend picks: when someone you follow pulls an Elite or Legendary gift
-- (not a pick or a sent share), your next sync within 24 hours offers you one
-- free pick of five face-down teams: their team plus four random teams from
-- the gift pool, shuffled by the server. One offer a day, each pull offered
-- once, 24 hours to pick. The slot order is never readable by the client.
--
-- Sending a share: once a day you can send one share that came from a gift to
-- a player you've followed each other with for 3+ days. Only gifted shares
-- you still hold count, and sales eat into gifted shares first, so selling
-- and rebuying never makes a share sendable. Shares you were sent can't be
-- sent on or traded up. A player can receive at most 3 a day. The sender's
-- share leaves as a zero-coin EXPIRY (like trade-ups, outside investing P&L)
-- and arrives as a gift at its current price.

CREATE TABLE public.friend_streaks (
  user_a UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  user_b UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  started_by UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  started_on DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_a,user_b),
  CHECK (user_a<user_b)
);
CREATE INDEX friend_streaks_user_b_idx ON public.friend_streaks(user_b);

CREATE TABLE public.friend_picks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  source_user UUID REFERENCES public.users(id) ON DELETE SET NULL,
  source_reward UUID NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('elite','legendary')),
  teams UUID[] NOT NULL CHECK (cardinality(teams)=5),
  picked SMALLINT CHECK (picked BETWEEN 0 AND 4),
  reward_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  picked_at TIMESTAMPTZ,
  UNIQUE (user_id,day),
  UNIQUE (user_id,source_reward)
);

CREATE TABLE public.game_share_sends (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES public.teams(id),
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity=1),
  price NUMERIC NOT NULL,
  sender_day DATE NOT NULL,
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (sender_id,sender_day)
);
CREATE INDEX game_share_sends_recipient_idx ON public.game_share_sends(recipient_id,created_at);
CREATE INDEX game_share_sends_sender_team_idx ON public.game_share_sends(sender_id,team_id);

ALTER TABLE public.friend_streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friend_picks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_share_sends ENABLE ROW LEVEL SECURITY;
-- Pairs are public gameplay, like follows. Picks have no policy: the slot
-- order must stay server-side. Sends are visible to both sides.
CREATE POLICY friend_streaks_read ON public.friend_streaks FOR SELECT TO authenticated USING (true);
CREATE POLICY game_share_sends_read ON public.game_share_sends FOR SELECT TO authenticated
  USING (sender_id=auth.uid() OR recipient_id=auth.uid());
REVOKE ALL ON public.friend_streaks,public.friend_picks,public.game_share_sends FROM anon,authenticated;
GRANT SELECT ON public.friend_streaks,public.game_share_sends TO authenticated;

-- ---------------------------------------------------------------- streaks --

CREATE OR REPLACE FUNCTION public.are_mutual_friends(p_a UUID,p_b UUID,p_days INTEGER DEFAULT 0)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT p_a<>p_b
    AND EXISTS(SELECT 1 FROM follows WHERE follower_id=p_a AND followee_id=p_b AND created_at<=NOW()-make_interval(days=>p_days))
    AND EXISTS(SELECT 1 FROM follows WHERE follower_id=p_b AND followee_id=p_a AND created_at<=NOW()-make_interval(days=>p_days))
    AND NOT EXISTS(SELECT 1 FROM player_blocks WHERE (blocker_id=p_a AND blocked_id=p_b) OR (blocker_id=p_b AND blocked_id=p_a))
$$;
REVOKE ALL ON FUNCTION public.are_mutual_friends(UUID,UUID,INTEGER) FROM PUBLIC,anon,authenticated;

-- Shared days in a row ending on p_today or the day before, from p_start.
-- A friend a timezone ahead may already be on p_today+1; that day counts.
CREATE OR REPLACE FUNCTION public.friend_streak_length(p_a UUID,p_b UUID,p_start DATE,p_today DATE)
RETURNS INTEGER
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  WITH d AS (
    SELECT a.day FROM game_visits a JOIN game_visits b ON b.day=a.day AND b.user_id=p_b
    WHERE a.user_id=p_a AND a.day>=p_start AND a.day<=p_today+1
  ), r AS (SELECT day,day-(row_number() OVER (ORDER BY day))::int AS grp FROM d)
  SELECT CASE WHEN max(day)>=p_today-1
    THEN (SELECT count(*)::int FROM r WHERE grp=(SELECT grp FROM r ORDER BY day DESC LIMIT 1)) ELSE 0 END
  FROM r
$$;
REVOKE ALL ON FUNCTION public.friend_streak_length(UUID,UUID,DATE,DATE) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.player_today(p_user UUID)
RETURNS DATE
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT (NOW() AT TIME ZONE COALESCE((SELECT timezone FROM game_states WHERE user_id=p_user),'UTC'))::date
$$;
REVOKE ALL ON FUNCTION public.player_today(UUID) FROM PUBLIC,anon,authenticated;

-- A player's friend streaks (as seen from their calendar), plus what the
-- viewer can do with them. Hidden when either side blocked the viewer.
CREATE OR REPLACE FUNCTION public.get_friend_streaks(p_user UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid(); today DATE; mine INTEGER; theirs INTEGER;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  today:=player_today(p_user);
  SELECT count(*) INTO mine FROM friend_streaks WHERE uid IN (user_a,user_b);
  SELECT count(*) INTO theirs FROM friend_streaks WHERE p_user IN (user_a,user_b);
  RETURN jsonb_build_object(
    'streaks',COALESCE((SELECT jsonb_agg(jsonb_build_object('userId',o.id,'username',public_username(o.username),
        'avatarKey',o.avatar_key,'streak',friend_streak_length(fs.user_a,fs.user_b,fs.started_on,today),
        'withMe',o.id=uid) ORDER BY fs.created_at)
      FROM friend_streaks fs JOIN users o ON o.id=CASE WHEN fs.user_a=p_user THEN fs.user_b ELSE fs.user_a END
      WHERE p_user IN (fs.user_a,fs.user_b)
        AND NOT EXISTS(SELECT 1 FROM player_blocks b WHERE (b.blocker_id=uid AND b.blocked_id IN (o.id,p_user))
          OR (b.blocked_id=uid AND b.blocker_id IN (o.id,p_user)))),'[]'::jsonb),
    'canStart',p_user<>uid AND mine<5 AND theirs<5 AND are_mutual_friends(uid,p_user)
      AND NOT EXISTS(SELECT 1 FROM friend_streaks WHERE user_a=LEAST(uid,p_user) AND user_b=GREATEST(uid,p_user)),
    'slotsLeft',5-mine);
END;
$$;
REVOKE ALL ON FUNCTION public.get_friend_streaks(UUID) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_friend_streaks(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.start_friend_streak(p_friend UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  IF p_friend IS NULL OR p_friend=uid THEN RAISE EXCEPTION 'Pick a friend.' USING ERRCODE='P0001'; END IF;
  -- Both players, in a fixed order, so two starts can't pass the 5 limit.
  PERFORM 1 FROM users WHERE id IN (uid,p_friend) ORDER BY id FOR UPDATE;
  IF NOT are_mutual_friends(uid,p_friend) THEN
    RAISE EXCEPTION 'Follow each other to start a streak.' USING ERRCODE='P0001';
  END IF;
  IF EXISTS(SELECT 1 FROM friend_streaks WHERE user_a=LEAST(uid,p_friend) AND user_b=GREATEST(uid,p_friend)) THEN
    RETURN get_friend_streaks(p_friend);
  END IF;
  IF (SELECT count(*) FROM friend_streaks WHERE uid IN (user_a,user_b))>=5 THEN
    RAISE EXCEPTION 'You already have 5 friend streaks.' USING ERRCODE='P0001';
  END IF;
  IF (SELECT count(*) FROM friend_streaks WHERE p_friend IN (user_a,user_b))>=5 THEN
    RAISE EXCEPTION 'They already have 5 friend streaks.' USING ERRCODE='P0001';
  END IF;
  INSERT INTO friend_streaks(user_a,user_b,started_by,started_on)
  VALUES(LEAST(uid,p_friend),GREATEST(uid,p_friend),uid,player_today(uid));
  RETURN get_friend_streaks(p_friend);
END;
$$;
REVOKE ALL ON FUNCTION public.start_friend_streak(UUID) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.start_friend_streak(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.end_friend_streak(p_friend UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  DELETE FROM friend_streaks WHERE user_a=LEAST(uid,p_friend) AND user_b=GREATEST(uid,p_friend);
  RETURN get_friend_streaks(p_friend);
END;
$$;
REVOKE ALL ON FUNCTION public.end_friend_streak(UUID) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.end_friend_streak(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.end_friend_streak_on_unfollow()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  DELETE FROM friend_streaks
  WHERE user_a=LEAST(OLD.follower_id,OLD.followee_id) AND user_b=GREATEST(OLD.follower_id,OLD.followee_id);
  RETURN OLD;
END;
$$;
REVOKE ALL ON FUNCTION public.end_friend_streak_on_unfollow() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER end_friend_streak_on_unfollow AFTER DELETE ON public.follows
  FOR EACH ROW EXECUTE FUNCTION public.end_friend_streak_on_unfollow();

-- ------------------------------------------------------------------ picks --

-- Offers today's pick if a followed player pulled Elite+ in the last 24h.
-- Caller holds the player lock.
CREATE OR REPLACE FUNCTION public.offer_friend_pick(p_user UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE today DATE:=player_today(p_user); src RECORD; others UUID[];
BEGIN
  IF EXISTS(SELECT 1 FROM friend_picks WHERE user_id=p_user AND day=today) THEN RETURN; END IF;
  SELECT r.id,r.user_id,(r.share->>'teamId')::uuid AS team_id,gift_tier((r.share->>'price')::numeric) AS tier INTO src
  FROM game_rewards r JOIN follows f ON f.follower_id=p_user AND f.followee_id=r.user_id
  WHERE r.user_id<>p_user AND r.share IS NOT NULL AND r.kind NOT IN ('pick','sent')
    AND (r.share->>'price')::numeric>=10 AND r.created_at>NOW()-INTERVAL '24 hours'
    AND NOT EXISTS(SELECT 1 FROM friend_picks p WHERE p.user_id=p_user AND p.source_reward=r.id)
    AND NOT EXISTS(SELECT 1 FROM player_blocks b WHERE (b.blocker_id=p_user AND b.blocked_id=r.user_id)
      OR (b.blocker_id=r.user_id AND b.blocked_id=p_user))
    AND EXISTS(SELECT 1 FROM gift_pool_teams() p WHERE p.team_id=(r.share->>'teamId')::uuid)
  ORDER BY r.created_at DESC LIMIT 1;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT array_agg(team_id) INTO others FROM (
    SELECT p.team_id FROM gift_pool_teams() p WHERE p.team_id<>src.team_id ORDER BY random() LIMIT 4) x;
  IF COALESCE(cardinality(others),0)<4 THEN RETURN; END IF;
  INSERT INTO friend_picks(user_id,day,source_user,source_reward,tier,teams,expires_at)
  SELECT p_user,today,src.user_id,src.id,src.tier,array_agg(t ORDER BY random()),NOW()+INTERVAL '24 hours'
  FROM unnest(others||src.team_id) t
  ON CONFLICT DO NOTHING;
END;
$$;
REVOKE ALL ON FUNCTION public.offer_friend_pick(UUID) FROM PUBLIC,anon,authenticated;

-- The open offer, with its five teams in name order (never slot order).
CREATE OR REPLACE FUNCTION public.friend_pick_offer(p_user UUID)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT jsonb_build_object('id',p.id,'tier',p.tier,'expiresAt',p.expires_at,
    'from',jsonb_build_object('id',u.id,'username',public_username(u.username)),
    'teams',(SELECT jsonb_agg(jsonb_build_object('ticker',t.team_abbreviation,'teamName',t.full_name,'league',t.sport,
      'color',t.color,'secondary',t.secondary_color) ORDER BY t.full_name) FROM teams t WHERE t.id=ANY(p.teams)))
  FROM friend_picks p JOIN users u ON u.id=p.source_user
  WHERE p.user_id=p_user AND p.picked IS NULL AND p.expires_at>NOW()
  ORDER BY p.created_at DESC LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.friend_pick_offer(UUID) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.take_friend_pick(p_offer UUID,p_slot INTEGER)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid(); p friend_picks%ROWTYPE; team UUID; reward UUID; from_name TEXT;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  IF p_slot IS NULL OR p_slot NOT BETWEEN 0 AND 4 THEN RAISE EXCEPTION 'Pick one of the five.' USING ERRCODE='P0001'; END IF;
  PERFORM 1 FROM users WHERE id=uid FOR UPDATE;
  SELECT * INTO p FROM friend_picks WHERE id=p_offer AND user_id=uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'That pick is gone.' USING ERRCODE='P0001'; END IF;
  IF p.picked IS NOT NULL THEN RAISE EXCEPTION 'You already picked.' USING ERRCODE='P0001'; END IF;
  IF p.expires_at<=NOW() THEN RAISE EXCEPTION 'That pick expired.' USING ERRCODE='P0001'; END IF;
  -- Checked over all five so the error never hints at what's in a slot.
  IF EXISTS(SELECT 1 FROM unnest(p.teams) x(id) JOIN teams t ON t.id=x.id JOIN team_prices tp ON tp.team_id=t.id
    WHERE t.is_locked OR tp.current_price<0.5) THEN
    RAISE EXCEPTION 'One of these teams is playing. Try again after the game.' USING ERRCODE='P0001';
  END IF;
  team:=p.teams[p_slot+1];
  SELECT public_username(username) INTO from_name FROM users WHERE id=p.source_user;
  reward:=gift_insert(uid,'pick:'||p.id,'pick','Friend pick',1,team,
    jsonb_build_object('from',COALESCE(from_name,'a friend')),true);
  UPDATE friend_picks SET picked=p_slot,picked_at=NOW(),reward_id=reward WHERE id=p.id;
  RETURN jsonb_build_object('slot',p_slot,
    'share',(SELECT share FROM game_rewards WHERE id=reward),
    'slots',(SELECT jsonb_agg(jsonb_build_object('ticker',t.team_abbreviation,'teamName',t.full_name,'league',t.sport,
      'color',t.color,'secondary',t.secondary_color,'price',tp.current_price) ORDER BY x.n)
      FROM unnest(p.teams) WITH ORDINALITY x(id,n) JOIN teams t ON t.id=x.id JOIN team_prices tp ON tp.team_id=t.id));
END;
$$;
REVOKE ALL ON FUNCTION public.take_friend_pick(UUID,INTEGER) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.take_friend_pick(UUID,INTEGER) TO authenticated;

-- ------------------------------------------------------------------ sends --

-- Gifted shares a player can still send, per team. Received shares never
-- count; trade-ups, earlier sends and every sale since the team's first gift
-- come off the gifted total first.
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

-- Why a send isn't possible right now, or NULL.
CREATE OR REPLACE FUNCTION public.share_send_block(p_sender UUID,p_friend UUID)
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT CASE
    WHEN NOT are_mutual_friends(p_sender,p_friend) THEN 'Follow each other to send shares.'
    WHEN NOT are_mutual_friends(p_sender,p_friend,3) THEN 'You can send shares after 3 days of following each other.'
    WHEN NOT EXISTS(SELECT 1 FROM users WHERE id=p_friend AND onboarded_at IS NOT NULL) THEN 'They can’t get shares yet.'
    WHEN EXISTS(SELECT 1 FROM game_share_sends WHERE sender_id=p_sender AND sender_day=player_today(p_sender))
      THEN 'You sent a share today. Send another tomorrow.'
    WHEN (SELECT count(*) FROM game_share_sends WHERE recipient_id=p_friend AND created_at>NOW()-INTERVAL '24 hours')>=3
      THEN 'They got 3 shares today. Try tomorrow.'
    WHEN NOT EXISTS(SELECT 1 FROM gift_sendable_shares(p_sender) WHERE available>0)
      THEN 'Shares from opened gifts can be sent.'
  END
$$;
REVOKE ALL ON FUNCTION public.share_send_block(UUID,UUID) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.get_share_send(p_friend UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid(); reason TEXT;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  reason:=share_send_block(uid,p_friend);
  RETURN jsonb_build_object('mutual',are_mutual_friends(uid,p_friend),'reason',reason,
    'shares',CASE WHEN reason IS NULL THEN COALESCE((SELECT jsonb_agg(jsonb_build_object('teamId',t.id,'ticker',t.team_abbreviation,
        'teamName',t.full_name,'league',t.sport,'color',t.color,'secondary',t.secondary_color,'price',s.price,
        'available',s.available) ORDER BY s.price DESC,t.full_name)
      FROM gift_sendable_shares(uid) s JOIN teams t ON t.id=s.team_id WHERE s.available>0),'[]'::jsonb) ELSE '[]'::jsonb END);
END;
$$;
REVOKE ALL ON FUNCTION public.get_share_send(UUID) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_share_send(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.send_gift_share(p_friend UUID,p_team UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid(); reason TEXT; avail INTEGER; h holdings%ROWTYPE; balance_now NUMERIC; basis NUMERIC;
  price_now NUMERIC; team_name TEXT; friend_name TEXT; my_name TEXT; tx UUID; send_id UUID;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  IF p_friend IS NULL OR p_friend=uid THEN RAISE EXCEPTION 'Pick a friend.' USING ERRCODE='P0001'; END IF;
  -- Both players, in a fixed order (the sender's holdings and the friend's
  -- grant), before anything is read.
  PERFORM 1 FROM users WHERE id IN (uid,p_friend) ORDER BY id FOR UPDATE;
  reason:=share_send_block(uid,p_friend);
  IF reason IS NOT NULL THEN RAISE EXCEPTION '%',reason USING ERRCODE='P0001'; END IF;
  SELECT available,price INTO avail,price_now FROM gift_sendable_shares(uid) WHERE team_id=p_team;
  IF COALESCE(avail,0)<1 THEN RAISE EXCEPTION 'Pick a share from an opened gift.' USING ERRCODE='P0001'; END IF;
  SELECT balance,public_username(username) INTO balance_now,my_name FROM users WHERE id=uid;
  SELECT public_username(username) INTO friend_name FROM users WHERE id=p_friend;
  SELECT full_name INTO team_name FROM teams WHERE id=p_team;
  SELECT * INTO h FROM holdings WHERE user_id=uid AND team_id=p_team FOR UPDATE;
  basis:=round(h.total_cost/h.quantity,2);
  IF h.quantity=1 THEN
    DELETE FROM holdings WHERE id=h.id;
  ELSE
    UPDATE holdings SET quantity=quantity-1,total_cost=GREATEST(0,total_cost-basis),last_updated_at=NOW() WHERE id=h.id;
  END IF;
  INSERT INTO transactions(user_id,type,team_id,quantity,price_per_share,amount,balance_after,fee,description,status,cost_basis,realized_pnl)
  VALUES(uid,'EXPIRY',p_team,1,price_now,0,balance_now,0,'Sent 1 share of '||team_name||' to '||friend_name,'COMPLETED',0,0)
  RETURNING id INTO tx;
  INSERT INTO game_share_sends(sender_id,recipient_id,team_id,price,sender_day,transaction_id)
  VALUES(uid,p_friend,p_team,price_now,player_today(uid),tx) RETURNING id INTO send_id;
  IF gift_insert(p_friend,'sent:'||send_id,'sent',my_name,1,p_team,jsonb_build_object('from',my_name)) IS NULL THEN
    RAISE EXCEPTION 'Could not send that share. Try again.' USING ERRCODE='P0001';
  END IF;
  RETURN jsonb_build_object('teamName',team_name,'friend',friend_name);
END;
$$;
REVOKE ALL ON FUNCTION public.send_gift_share(UUID,UUID) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.send_gift_share(UUID,UUID) TO authenticated;

-- Trade-ups take opened gifts the player still holds, minus shares already
-- traded or sent. Shares a friend sent can't be traded up.
CREATE OR REPLACE FUNCTION public.gift_trade_up_shares(p_user UUID)
RETURNS TABLE(team_id UUID,tier TEXT,price NUMERIC,available INTEGER)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT h.team_id,gift_tier(tp.current_price),tp.current_price,
    LEAST(h.quantity,COALESCE(g.q,0)-COALESCE(c.q,0)-COALESCE(s.q,0))::int
  FROM holdings h
  JOIN teams t ON t.id=h.team_id
  JOIN team_prices tp ON tp.team_id=h.team_id
  LEFT JOIN (SELECT (share->>'teamId')::uuid AS team_id,sum((share->>'quantity')::int) AS q
    FROM game_rewards WHERE user_id=p_user AND share IS NOT NULL AND seen_at IS NOT NULL AND kind<>'sent' GROUP BY 1) g ON g.team_id=h.team_id
  LEFT JOIN (SELECT i.team_id,sum(i.quantity) AS q FROM game_trade_up_inputs i WHERE i.user_id=p_user GROUP BY 1) c ON c.team_id=h.team_id
  LEFT JOIN (SELECT x.team_id,sum(x.quantity) AS q FROM game_share_sends x WHERE x.sender_id=p_user GROUP BY 1) s ON s.team_id=h.team_id
  WHERE h.user_id=p_user AND NOT t.is_locked AND tp.current_price>=0.5
    AND NOT EXISTS(SELECT 1 FROM season_payouts sp WHERE sp.sport=t.sport AND sp.status='PENDING')
    AND LEAST(h.quantity,COALESCE(g.q,0)-COALESCE(c.q,0)-COALESCE(s.q,0))>0
$$;

-- A gift can now carry a multiplier: one opening, one random team, N shares
-- of it. Badges pay one gift of 2 shares (not two openings), challenges one
-- gift of 1 share, and the invite bonus becomes one gift of 25 shares for both
-- players instead of 100 coins. The `openings` columns now mean shares per gift.
ALTER TABLE public.game_rewards DROP CONSTRAINT game_rewards_kind_check;
ALTER TABLE public.game_rewards ADD CONSTRAINT game_rewards_kind_check
  CHECK (kind IN ('daily','challenge','badge','milestone','season','referral'));
ALTER TABLE public.game_rewards DROP CONSTRAINT game_rewards_share_valid;
ALTER TABLE public.game_rewards ADD CONSTRAINT game_rewards_share_valid CHECK (
  (share IS NULL AND share_value IS NULL) OR
  (share IS NOT NULL AND share_value IS NOT NULL AND kind IN ('daily','challenge','badge','referral') AND amount=0
    AND share_value>=0.5 AND jsonb_typeof(share)='object'
    AND share ?& ARRAY['teamId','ticker','teamName','league','color','secondary','quantity','value']
    AND (share->>'quantity')::int>=1 AND (share->>'value')::numeric=share_value)
);
COMMENT ON COLUMN public.game_challenges.openings IS 'Shares of one random team paid by the gift.';
COMMENT ON COLUMN public.game_badges.openings IS 'Shares of one random team paid by the gift.';

DROP FUNCTION public.grant_share_opening(UUID,TEXT,TEXT,TEXT);
CREATE FUNCTION public.grant_share_opening(p_user UUID,p_key TEXT,p_kind TEXT,p_name TEXT,p_quantity INTEGER DEFAULT 1)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE gift RECORD; reward_id UUID; tx UUID; balance_now NUMERIC; snapshot JSONB;
BEGIN
  -- Callers cannot race a trade or another grant.
  SELECT balance INTO balance_now FROM users WHERE id=p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found.'; END IF;
  IF p_quantity<1 THEN RAISE EXCEPTION 'A gift needs at least one share.'; END IF;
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
    'secondary',gift.secondary_color,'quantity',p_quantity,'price',gift.current_price,
    'value',gift.current_price*p_quantity,
    'pool',gift.pool_size,'sports',gift.pool_sports);
  -- Daily and invite gifts land straight in the inbox; challenge and badge
  -- gifts wait on their chip until the player claims them.
  INSERT INTO game_rewards(user_id,key,kind,name,amount,detail,share_value,share,claimed_at)
  VALUES(p_user,p_key,p_kind,p_name,0,
    CASE WHEN p_quantity=1 THEN 'One free share of '||gift.full_name
      ELSE p_quantity||' free shares of '||gift.full_name END||' were added to your portfolio.',
    gift.current_price*p_quantity,snapshot,
    CASE WHEN p_kind IN ('daily','referral') THEN NOW() END)
  ON CONFLICT(user_id,key) DO NOTHING RETURNING id INTO reward_id;
  IF reward_id IS NULL THEN RETURN false; END IF;
  INSERT INTO holdings(user_id,team_id,sport,quantity,average_cost,total_cost)
  VALUES(p_user,gift.id,gift.sport,p_quantity,gift.current_price,gift.current_price*p_quantity)
  ON CONFLICT(user_id,team_id) DO UPDATE SET
    quantity=holdings.quantity+EXCLUDED.quantity,
    total_cost=holdings.total_cost+EXCLUDED.total_cost,
    average_cost=round((holdings.total_cost+EXCLUDED.total_cost)/(holdings.quantity+EXCLUDED.quantity),2),
    last_updated_at=NOW();
  -- A zero-coin BONUS records the asset without pretending it was a paid trade.
  INSERT INTO transactions(user_id,type,team_id,quantity,price_per_share,amount,balance_after,fee,description,status)
  VALUES(p_user,'BONUS',gift.id,p_quantity,gift.current_price,0,balance_now,0,
    CASE WHEN p_kind='daily' THEN 'Daily free share' WHEN p_kind='referral' THEN 'Invite bonus'
      ELSE 'Game reward: '||p_name END
      ||': '||p_quantity||CASE WHEN p_quantity=1 THEN ' share of ' ELSE ' shares of ' END
      ||gift.full_name||' at '||format_sc(gift.current_price),'COMPLETED')
  RETURNING id INTO tx;
  UPDATE game_rewards SET transaction_id=tx WHERE id=reward_id;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.grant_share_opening(UUID,TEXT,TEXT,TEXT,INTEGER) FROM PUBLIC,anon,authenticated;

-- One gift of p_openings shares; coins only when no team is eligible.
CREATE OR REPLACE FUNCTION public.award_share_openings(p_user UUID,p_key TEXT,p_kind TEXT,p_name TEXT,p_openings INTEGER,p_coins INTEGER,p_detail TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF p_openings<1 OR NOT grant_share_opening(p_user,p_key,p_kind,p_name,p_openings) THEN
    PERFORM award_game_reward(p_user,p_key,p_kind,p_name,p_coins,p_detail);
  END IF;
END;
$$;

-- Both players get a 25-share gift when the invited player first buys.
CREATE OR REPLACE FUNCTION public.complete_referral(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r referrals%ROWTYPE;
  v_balance NUMERIC;
  v_referrer_name TEXT;
  v_referred_name TEXT;
  v_value NUMERIC;
BEGIN
  SELECT * INTO r FROM referrals
  WHERE referred_id = p_user_id AND status = 'PENDING'
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  UPDATE referrals SET status = 'COMPLETED', completed_at = NOW()
  WHERE referred_id = p_user_id;

  SELECT public_username(username) INTO v_referrer_name FROM users WHERE id = r.referrer_id;
  SELECT public_username(username) INTO v_referred_name FROM users WHERE id = r.referred_id;

  IF grant_share_opening(r.referrer_id, 'referral:' || r.referred_id, 'referral', 'Invite bonus', 25) THEN
    SELECT share_value INTO v_value FROM game_rewards
    WHERE user_id = r.referrer_id AND key = 'referral:' || r.referred_id;
    UPDATE users
    SET referral_count = referral_count + 1,
        referral_earnings = referral_earnings + v_value
    WHERE id = r.referrer_id;
  ELSE
    UPDATE users
    SET balance = balance + r.bonus,
        referral_count = referral_count + 1,
        referral_earnings = referral_earnings + r.bonus
    WHERE id = r.referrer_id
    RETURNING balance INTO v_balance;
    INSERT INTO transactions (user_id, type, amount, balance_after, description)
    VALUES (r.referrer_id, 'BONUS', r.bonus, v_balance,
      'Invite bonus: ' || v_referred_name || ' made their first trade (+' || format_sc(r.bonus) || ')');
  END IF;

  IF NOT grant_share_opening(r.referred_id, 'referral:' || r.referred_id, 'referral', 'Invite bonus', 25) THEN
    UPDATE users SET balance = balance + r.bonus
    WHERE id = r.referred_id
    RETURNING balance INTO v_balance;
    INSERT INTO transactions (user_id, type, amount, balance_after, description)
    VALUES (r.referred_id, 'BONUS', r.bonus, v_balance,
      'Invite bonus: joined with ' || v_referrer_name || '''s invite (+' || format_sc(r.bonus) || ')');
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.complete_referral(UUID) FROM PUBLIC, anon, authenticated;

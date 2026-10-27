-- Backlog #13: the invited friend's 25-share gift now arrives when they apply
-- the invite (at sign-up), not on their first trade. The inviter's half still
-- waits for that first trade, which keeps alt-account farming from paying
-- the inviter.
--
-- Both halves keep the reward key 'referral:<friend id>' (one per player), so
-- every grant is idempotent: a friend who was already paid is never paid
-- again, and referrals that completed before this change are untouched
-- (complete_referral only ever processes PENDING rows; redeem rejects a
-- second code).

-- The friend's gift. No-op when it was already granted. Coins only when no
-- team is eligible, recorded under the same key so it can't repeat either.
CREATE OR REPLACE FUNCTION public.grant_referral_friend_gift(p_referred UUID, p_referrer UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_key TEXT := 'referral:' || p_referred;
  v_bonus NUMERIC;
  v_referrer_name TEXT;
BEGIN
  -- Same lock order as trades and the game sync.
  PERFORM 1 FROM users WHERE id = p_referred FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found.'; END IF;
  IF EXISTS (SELECT 1 FROM game_rewards WHERE user_id = p_referred AND key = v_key) THEN
    RETURN false;
  END IF;
  IF grant_share_opening(p_referred, v_key, 'referral', 'Invite bonus', 25) THEN
    RETURN true;
  END IF;
  SELECT bonus INTO v_bonus FROM referrals WHERE referred_id = p_referred;
  SELECT public_username(username) INTO v_referrer_name FROM users WHERE id = p_referrer;
  PERFORM award_game_reward(p_referred, v_key, 'referral', 'Invite bonus',
    COALESCE(v_bonus, 100)::INTEGER, 'You joined with ' || v_referrer_name || '’s invite.');
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.grant_referral_friend_gift(UUID, UUID) FROM PUBLIC, anon, authenticated;

-- On the friend's first buy: the inviter's 25-share gift. The friend's gift
-- is normally already paid at sign-up; the call below only covers invites
-- applied before this change.
CREATE OR REPLACE FUNCTION public.complete_referral(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r referrals%ROWTYPE;
  v_balance NUMERIC;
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

  SELECT public_username(username) INTO v_referred_name FROM users WHERE id = r.referred_id;

  IF grant_share_opening(r.referrer_id, 'referral:' || r.referred_id, 'referral', 'Invite bonus', 25) THEN
    SELECT share_value INTO v_value FROM game_rewards
    WHERE user_id = r.referrer_id AND key = 'referral:' || r.referred_id;
    UPDATE users
    SET referral_count = referral_count + 1,
        referral_earnings = referral_earnings + v_value
    WHERE id = r.referrer_id;
  ELSIF NOT EXISTS (SELECT 1 FROM game_rewards WHERE user_id = r.referrer_id AND key = 'referral:' || r.referred_id) THEN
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

  PERFORM grant_referral_friend_gift(r.referred_id, r.referrer_id);
END;
$$;
REVOKE ALL ON FUNCTION public.complete_referral(UUID) FROM PUBLIC, anon, authenticated;

-- Applying an invite pays the friend's gift right away. The response adds
-- `gift`: true when this call granted it.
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

  -- Lock first so two taps can't both pass the "already used" check.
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

  IF EXISTS (SELECT 1 FROM transactions WHERE user_id = v_me AND type = 'BUY') THEN
    PERFORM complete_referral(v_me);
  END IF;

  RETURN jsonb_build_object(
    'referrer_id', v_referrer,
    'referrer_username', (SELECT public_username(username) FROM users WHERE id = v_referrer),
    'status', (SELECT status FROM referrals WHERE referred_id = v_me),
    'gift', v_gift
  );
END;
$$;
REVOKE ALL ON FUNCTION public.redeem_referral_code(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_referral_code(TEXT) TO authenticated;

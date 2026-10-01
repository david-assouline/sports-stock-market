-- Audit corrections: full-length codes, trigger permissions, private quantities,
-- and 100 SC for new and pending referrals. Completed payouts are untouched.

ALTER TABLE public.referrals ALTER COLUMN bonus SET DEFAULT 100;
UPDATE public.referrals SET bonus = 100 WHERE status = 'PENDING';
ALTER TABLE public.referral_invitations ALTER COLUMN bonus_amount SET DEFAULT 100;

CREATE OR REPLACE FUNCTION public.gen_referral_code()
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SET search_path = public
AS $$
DECLARE
  v_code TEXT;
BEGIN
  LOOP
    SELECT string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', floor(random() * char_length('ABCDEFGHJKMNPQRSTUVWXYZ23456789'))::int + 1, 1), '')
      INTO v_code
      FROM generate_series(1, 6);
    EXIT WHEN NOT EXISTS (SELECT 1 FROM users WHERE referral_code = v_code);
  END LOOP;
  RETURN v_code;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_referral_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.referral_code IS NULL THEN
    NEW.referral_code := gen_referral_code();
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_referral()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'code', u.referral_code,
    'bonus', 100,
    'invited', (SELECT count(*) FROM referrals r WHERE r.referrer_id = u.id),
    'completed', (SELECT count(*) FROM referrals r WHERE r.referrer_id = u.id AND r.status = 'COMPLETED'),
    'earned', (SELECT coalesce(sum(r.bonus), 0) FROM referrals r WHERE r.referrer_id = u.id AND r.status = 'COMPLETED'),
    'can_redeem', NOT EXISTS (SELECT 1 FROM referrals r WHERE r.referred_id = u.id)
      AND u.created_at >= NOW() - INTERVAL '14 days',
    'invited_by', (SELECT public_username(x.username) FROM users x WHERE x.id = u.referred_by)
  )
  FROM users u
  WHERE u.id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION public.get_player_profile(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me UUID := auth.uid();
  v_user users%ROWTYPE;
  v_holdings_value NUMERIC;
  v_total NUMERIC;
  v_rank BIGINT;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'Sign in to view players.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_user FROM users WHERE id = p_user_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(SUM(h.quantity * tp.current_price), 0) INTO v_holdings_value
  FROM holdings h JOIN team_prices tp ON tp.team_id = h.team_id
  WHERE h.user_id = p_user_id;
  v_total := v_user.balance + v_holdings_value;

  SELECT 1 + count(*) INTO v_rank
  FROM (
    SELECT u.balance + COALESCE((
      SELECT SUM(h.quantity * tp.current_price)
      FROM holdings h JOIN team_prices tp ON tp.team_id = h.team_id
      WHERE h.user_id = u.id
    ), 0) AS tv
    FROM users u
  ) t
  WHERE t.tv > v_total;

  RETURN jsonb_build_object(
    'id', v_user.id,
    'username', public_username(v_user.username),
    'joined_at', v_user.created_at,
    'total_value', round(v_total, 2),
    'gain_pct', CASE WHEN v_user.deposits > 0
      THEN round((v_total - v_user.deposits) / v_user.deposits * 100, 2) ELSE 0 END,
    'rank', v_rank,
    'followers', (SELECT count(*) FROM follows WHERE followee_id = p_user_id),
    'following', (SELECT count(*) FROM follows WHERE follower_id = p_user_id),
    'is_me', p_user_id = v_me,
    'is_following', EXISTS (SELECT 1 FROM follows WHERE follower_id = v_me AND followee_id = p_user_id),
    'follows_me', EXISTS (SELECT 1 FROM follows WHERE follower_id = p_user_id AND followee_id = v_me),
    'holdings', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'team_id', t.id,
        'ticker', t.team_abbreviation,
        'team_name', t.team_name,
        'full_name', t.full_name,
        'league', t.sport,
        'color', t.color
      ) ORDER BY h.quantity * tp.current_price DESC)
      FROM holdings h
      JOIN teams t ON t.id = h.team_id
      JOIN team_prices tp ON tp.team_id = h.team_id
      WHERE h.user_id = p_user_id AND h.quantity > 0
    ), '[]'::jsonb),
    'recent_trades', COALESCE((
      SELECT jsonb_agg(x.trade ORDER BY x.created_at DESC)
      FROM (
        SELECT tx.created_at, jsonb_build_object(
          'type', tx.type,
          'team_id', t.id,
          'ticker', t.team_abbreviation,
          'team_name', t.team_name,
          'league', t.sport,
          'color', t.color,
          'created_at', tx.created_at
        ) AS trade
        FROM transactions tx
        JOIN teams t ON t.id = tx.team_id
        WHERE tx.user_id = p_user_id AND tx.type IN ('BUY', 'SELL')
        ORDER BY tx.created_at DESC
        LIMIT 10
      ) x
    ), '[]'::jsonb)
  );
END;
$$;

-- Social & growth: follows, invite codes with a first-trade bonus, public
-- player profiles, player search, and Daily / Weekly / Monthly leaderboards.
--
-- Follows were TEXT[] columns on users, which the RLS lockdown made
-- read-only; they move to a real table users can write their own rows in.
-- Referrals were email-only and credited by the client, which the lockdown
-- also broke; they become invite codes redeemed through an RPC, with the
-- 50 SC bonus credited server-side when the new player makes their first buy.

-- ============================================================================
-- HELPERS
-- ============================================================================

-- Public display name: a handful of legacy usernames are email addresses.
CREATE OR REPLACE FUNCTION public.public_username(p_username TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE WHEN p_username LIKE '%@%' THEN split_part(p_username, '@', 1) ELSE p_username END
$$;

-- ============================================================================
-- FOLLOWS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.follows (
  follower_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  followee_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (follower_id, followee_id),
  CHECK (follower_id <> followee_id)
);

CREATE INDEX IF NOT EXISTS idx_follows_followee ON public.follows(followee_id);

ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Signed-in users can view follows" ON public.follows
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can follow as themselves" ON public.follows
  FOR INSERT TO authenticated WITH CHECK (follower_id = auth.uid());
CREATE POLICY "Users can unfollow as themselves" ON public.follows
  FOR DELETE TO authenticated USING (follower_id = auth.uid());

GRANT SELECT, INSERT, DELETE ON public.follows TO authenticated;

-- Carry over existing follows from the legacy array (ids stored as text).
INSERT INTO public.follows (follower_id, followee_id)
SELECT u.id, f::uuid
FROM public.users u, unnest(u.following) AS f
WHERE f ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND f::uuid <> u.id
  AND EXISTS (SELECT 1 FROM public.users x WHERE x.id = f::uuid)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- INVITE CODES
-- ============================================================================

-- 6 characters, no look-alikes (0/O, 1/I/L).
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
    SELECT string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', floor(random() * 31)::int + 1, 1), '')
      INTO v_code
      FROM generate_series(1, 6);
    EXIT WHEN NOT EXISTS (SELECT 1 FROM users WHERE referral_code = v_code);
  END LOOP;
  RETURN v_code;
END;
$$;

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS referral_code TEXT;
UPDATE public.users SET referral_code = public.gen_referral_code() WHERE referral_code IS NULL;
ALTER TABLE public.users ALTER COLUMN referral_code SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_referral_code ON public.users(referral_code);

CREATE OR REPLACE FUNCTION public.set_referral_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.referral_code IS NULL THEN
    NEW.referral_code := gen_referral_code();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_users_referral_code ON public.users;
CREATE TRIGGER set_users_referral_code BEFORE INSERT ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_referral_code();

-- One row per invited player (a player can only be invited once).
CREATE TABLE IF NOT EXISTS public.referrals (
  referred_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  referrer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  status referral_status NOT NULL DEFAULT 'PENDING',
  bonus DECIMAL(12, 2) NOT NULL DEFAULT 50 CHECK (bonus >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  CHECK (referrer_id <> referred_id)
);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON public.referrals(referrer_id, status);

ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Players can view their own referrals" ON public.referrals
  FOR SELECT TO authenticated USING (auth.uid() IN (referrer_id, referred_id));

GRANT SELECT ON public.referrals TO authenticated;

-- Email invites are logged here for rate limiting. The same address may be
-- invited by more than one player, so uniqueness is per inviter.
ALTER TABLE public.referral_invitations DROP CONSTRAINT IF EXISTS referral_invitations_invited_email_key;
CREATE UNIQUE INDEX IF NOT EXISTS idx_referral_invitations_referrer_email
  ON public.referral_invitations(referrer_id, invited_email);
ALTER TABLE public.referral_invitations ALTER COLUMN bonus_amount SET DEFAULT 50;

-- Pays both sides once. Internal: called by the first-buy trigger and by
-- redeem_referral_code when the new player has already traded.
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

  UPDATE users
  SET balance = balance + r.bonus,
      referral_count = referral_count + 1,
      referral_earnings = referral_earnings + r.bonus
  WHERE id = r.referrer_id
  RETURNING balance INTO v_balance;
  INSERT INTO transactions (user_id, type, amount, balance_after, description)
  VALUES (r.referrer_id, 'BONUS', r.bonus, v_balance,
    'Invite bonus: ' || v_referred_name || ' made their first trade (+' || format_sc(r.bonus) || ')');

  UPDATE users SET balance = balance + r.bonus
  WHERE id = r.referred_id
  RETURNING balance INTO v_balance;
  INSERT INTO transactions (user_id, type, amount, balance_after, description)
  VALUES (r.referred_id, 'BONUS', r.bonus, v_balance,
    'Invite bonus: joined with ' || v_referrer_name || '''s invite (+' || format_sc(r.bonus) || ')');
END;
$$;

REVOKE ALL ON FUNCTION public.complete_referral(UUID) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.complete_referral_on_buy()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM complete_referral(NEW.user_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS complete_referral_after_buy ON public.transactions;
CREATE TRIGGER complete_referral_after_buy AFTER INSERT ON public.transactions
  FOR EACH ROW WHEN (NEW.type = 'BUY')
  EXECUTE FUNCTION public.complete_referral_on_buy();

-- New players enter a friend's code (typed at sign-up or carried by an invite
-- link). Both start following each other right away; the bonus waits for the
-- new player's first buy.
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
  IF EXISTS (SELECT 1 FROM referrals WHERE referred_id = v_me) THEN
    RAISE EXCEPTION 'You''ve already used an invite code.' USING ERRCODE = 'P0001';
  END IF;

  SELECT created_at INTO v_joined FROM users WHERE id = v_me;
  IF v_joined < NOW() - INTERVAL '14 days' THEN
    RAISE EXCEPTION 'Invite codes work in your first 14 days.' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO referrals (referred_id, referrer_id) VALUES (v_me, v_referrer);
  UPDATE users SET referred_by = v_referrer WHERE id = v_me;
  INSERT INTO follows (follower_id, followee_id)
  VALUES (v_me, v_referrer), (v_referrer, v_me)
  ON CONFLICT DO NOTHING;

  IF EXISTS (SELECT 1 FROM transactions WHERE user_id = v_me AND type = 'BUY') THEN
    PERFORM complete_referral(v_me);
  END IF;

  RETURN jsonb_build_object(
    'referrer_id', v_referrer,
    'referrer_username', (SELECT public_username(username) FROM users WHERE id = v_referrer),
    'status', (SELECT status FROM referrals WHERE referred_id = v_me)
  );
END;
$$;

-- The current player's code and invite stats.
CREATE OR REPLACE FUNCTION public.get_my_referral()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'code', u.referral_code,
    'bonus', 50,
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

-- ============================================================================
-- LEADERBOARD: all-time / day / week / month, everyone or people I follow
-- ============================================================================

DROP FUNCTION IF EXISTS public.get_leaderboard(INTEGER);

-- 'all' ranks total value (gain vs coins received). Periods rank gain % since
-- the period began in Eastern time, measured from the first daily snapshot in
-- the period (or the last one before it, or what the player started with).
CREATE OR REPLACE FUNCTION public.get_leaderboard(
  p_limit INTEGER DEFAULT 50,
  p_period TEXT DEFAULT 'all',
  p_scope TEXT DEFAULT 'everyone'
)
RETURNS TABLE (
  rank BIGINT,
  user_id UUID,
  username TEXT,
  total_value NUMERIC,
  gain_pct NUMERIC,
  is_me BOOLEAN,
  is_following BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH params AS (
    SELECT
      auth.uid() AS me,
      CASE WHEN p_period IN ('day', 'week', 'month') THEN p_period ELSE 'all' END AS period
  ),
  bounds AS (
    SELECT
      me,
      period,
      CASE WHEN period = 'all' THEN NULL
        ELSE date_trunc(period, NOW() AT TIME ZONE 'America/New_York') AT TIME ZONE 'America/New_York'
      END AS start_at
    FROM params
  ),
  pool AS (
    SELECT u.id, u.username AS uname, u.deposits, u.balance
    FROM users u, bounds b
    WHERE p_scope IS DISTINCT FROM 'following'
      OR u.id = b.me
      OR EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = b.me AND f.followee_id = u.id)
  ),
  vals AS (
    SELECT
      p.id,
      p.uname,
      p.deposits,
      p.balance + COALESCE((
        SELECT SUM(h.quantity * tp.current_price)
        FROM holdings h JOIN team_prices tp ON tp.team_id = h.team_id
        WHERE h.user_id = p.id
      ), 0) AS tv
    FROM pool p
  ),
  based AS (
    SELECT
      v.*,
      CASE WHEN b.period = 'all' THEN v.deposits ELSE COALESCE(
        (SELECT ph.total_value FROM portfolio_history ph
          WHERE ph.user_id = v.id AND ph.snapshot_at >= b.start_at
          ORDER BY ph.snapshot_at ASC LIMIT 1),
        (SELECT ph.total_value FROM portfolio_history ph
          WHERE ph.user_id = v.id AND ph.snapshot_at < b.start_at
          ORDER BY ph.snapshot_at DESC LIMIT 1),
        v.deposits
      ) END AS base,
      b.period,
      b.me
    FROM vals v, bounds b
  ),
  scored AS (
    SELECT
      id, uname, period, me,
      round(tv, 2) AS tv,
      CASE WHEN base > 0 THEN round((tv - base) / base * 100, 2) ELSE 0 END AS g
    FROM based
  ),
  ranked AS (
    SELECT
      RANK() OVER (ORDER BY CASE WHEN period = 'all' THEN tv ELSE g END DESC) AS rk,
      s.*
    FROM scored s
  )
  SELECT
    r.rk,
    r.id,
    public_username(r.uname),
    r.tv,
    r.g,
    r.id = r.me,
    EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = r.me AND f.followee_id = r.id)
  FROM ranked r
  WHERE r.rk <= LEAST(GREATEST(p_limit, 1), 200) OR r.id = r.me
  ORDER BY r.rk, public_username(r.uname)
$$;

-- ============================================================================
-- PLAYER PROFILES, SEARCH, FOLLOW LISTS
-- ============================================================================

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
    'cash', round(v_user.balance, 2),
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
        'color', t.color,
        'quantity', h.quantity,
        'price', tp.current_price,
        'value', round(h.quantity * tp.current_price, 2)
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
          'quantity', tx.quantity,
          'price', tx.price_per_share,
          'amount', tx.amount,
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

CREATE OR REPLACE FUNCTION public.search_players(p_query TEXT, p_limit INTEGER DEFAULT 20)
RETURNS TABLE (user_id UUID, username TEXT, is_following BOOLEAN)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH q AS (
    SELECT lower(btrim(coalesce(p_query, ''))) AS term
  ),
  pattern AS (
    SELECT term, replace(replace(replace(term, '\', '\\'), '%', '\%'), '_', '\_') AS esc FROM q
  )
  SELECT
    u.id,
    public_username(u.username),
    EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = auth.uid() AND f.followee_id = u.id)
  FROM users u, pattern p
  WHERE char_length(p.term) >= 2
    AND auth.uid() IS NOT NULL
    AND u.id <> auth.uid()
    AND lower(public_username(u.username)) LIKE '%' || p.esc || '%'
  ORDER BY
    (lower(public_username(u.username)) LIKE p.esc || '%') DESC,
    char_length(u.username),
    u.username
  LIMIT LEAST(GREATEST(p_limit, 1), 50)
$$;

CREATE OR REPLACE FUNCTION public.get_follow_list(p_user_id UUID, p_kind TEXT)
RETURNS TABLE (user_id UUID, username TEXT, is_following BOOLEAN, is_me BOOLEAN)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    u.id,
    public_username(u.username),
    EXISTS (SELECT 1 FROM follows x WHERE x.follower_id = auth.uid() AND x.followee_id = u.id),
    u.id = auth.uid()
  FROM follows f
  JOIN users u ON u.id = CASE WHEN p_kind = 'followers' THEN f.follower_id ELSE f.followee_id END
  WHERE auth.uid() IS NOT NULL
    AND CASE WHEN p_kind = 'followers' THEN f.followee_id ELSE f.follower_id END = p_user_id
  ORDER BY f.created_at DESC
  LIMIT 500
$$;

-- ============================================================================
-- GRANTS
-- ============================================================================

REVOKE ALL ON FUNCTION public.get_leaderboard(INTEGER, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_leaderboard(INTEGER, TEXT, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.get_player_profile(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_player_profile(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.search_players(TEXT, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_players(TEXT, INTEGER) TO authenticated;

REVOKE ALL ON FUNCTION public.get_follow_list(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_follow_list(UUID, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.redeem_referral_code(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_referral_code(TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.get_my_referral() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_referral() TO authenticated;

REVOKE ALL ON FUNCTION public.gen_referral_code() FROM PUBLIC, anon, authenticated;

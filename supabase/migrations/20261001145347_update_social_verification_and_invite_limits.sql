-- Audit: use the last close before each period; expose executed sale gains;
-- serialize email reservations so concurrent requests cannot bypass limits.

CREATE OR REPLACE FUNCTION public.execute_sell(p_team_id UUID, p_quantity INTEGER)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_team teams%ROWTYPE;
  v_price NUMERIC;
  v_balance NUMERIC;
  v_revenue NUMERIC;
  v_new_balance NUMERIC;
  v_holding holdings%ROWTYPE;
  v_remaining INTEGER;
  v_txn_id UUID;
  v_cost_basis NUMERIC;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to trade' USING ERRCODE = 'P0001', DETAIL = 'NOT_AUTHENTICATED';
  END IF;

  IF p_quantity IS NULL OR p_quantity < 1 OR p_quantity > 500 THEN
    RAISE EXCEPTION 'Quantity must be between 1 and 500 shares' USING ERRCODE = 'P0001', DETAIL = 'INVALID_QUANTITY';
  END IF;

  SELECT * INTO v_team FROM teams WHERE id = p_team_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Team not found' USING ERRCODE = 'P0001', DETAIL = 'TEAM_NOT_FOUND';
  END IF;

  IF v_team.is_locked THEN
    RAISE EXCEPTION 'Trading is locked for this team. %', COALESCE(v_team.lock_reason, 'Game in progress or upcoming.')
      USING ERRCODE = 'P0001', DETAIL = 'TEAM_LOCKED';
  END IF;

  SELECT current_price INTO v_price FROM team_prices WHERE team_id = p_team_id;
  IF v_price IS NULL THEN
    RAISE EXCEPTION 'Team pricing data not found' USING ERRCODE = 'P0001', DETAIL = 'PRICE_NOT_FOUND';
  END IF;

  SELECT balance INTO v_balance FROM users WHERE id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0001', DETAIL = 'USER_NOT_FOUND';
  END IF;

  SELECT * INTO v_holding FROM holdings WHERE user_id = v_user_id AND team_id = p_team_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'You don''t own any shares of this team' USING ERRCODE = 'P0001', DETAIL = 'NO_HOLDING';
  END IF;

  IF v_holding.quantity < p_quantity THEN
    RAISE EXCEPTION 'You only own % shares but tried to sell %', v_holding.quantity, p_quantity
      USING ERRCODE = 'P0001', DETAIL = 'INSUFFICIENT_SHARES';
  END IF;

  v_cost_basis := round(v_holding.total_cost * p_quantity / v_holding.quantity, 2);
  v_remaining := v_holding.quantity - p_quantity;
  IF v_remaining = 0 THEN
    DELETE FROM holdings WHERE id = v_holding.id;
  ELSE
    UPDATE holdings SET
      quantity = v_remaining,
      total_cost = round(v_holding.total_cost * v_remaining / v_holding.quantity, 2),
      last_updated_at = NOW()
    WHERE id = v_holding.id
    RETURNING * INTO v_holding;
  END IF;

  v_revenue := round(v_price * p_quantity, 2);
  v_new_balance := v_balance + v_revenue;
  UPDATE users SET balance = v_new_balance, last_trade_at = NOW() WHERE id = v_user_id;

  INSERT INTO transactions (user_id, type, team_id, quantity, price_per_share, amount, balance_after, fee, description, status)
  VALUES (
    v_user_id, 'SELL', p_team_id, p_quantity, v_price, v_revenue, v_new_balance, 0,
    format('Sold %s shares of %s at %s', p_quantity, v_team.full_name, format_sc(v_price)),
    'COMPLETED'
  )
  RETURNING id INTO v_txn_id;

  RETURN jsonb_build_object(
    'transaction_id', v_txn_id,
    'price', v_price,
    'quantity', p_quantity,
    'amount', v_revenue,
    'realized_gain', v_revenue - v_cost_basis,
    'realized_gain_pct', CASE WHEN v_cost_basis > 0 THEN round((v_revenue - v_cost_basis) / v_cost_basis * 100, 2) ELSE 0 END,
    'balance_after', v_new_balance,
    'holding_quantity', v_remaining,
    'holding_average_cost', CASE WHEN v_remaining > 0 THEN v_holding.average_cost END,
    'holding_total_cost', CASE WHEN v_remaining > 0 THEN v_holding.total_cost END
  );
END;
$$;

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
          WHERE ph.user_id = v.id AND ph.snapshot_at <= b.start_at
          ORDER BY ph.snapshot_at DESC LIMIT 1),
        (SELECT ph.total_value FROM portfolio_history ph
          WHERE ph.user_id = v.id AND ph.snapshot_at > b.start_at AND ph.snapshot_at <= NOW()
          ORDER BY ph.snapshot_at ASC LIMIT 1),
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
      ROW_NUMBER() OVER (
        ORDER BY CASE WHEN period = 'all' THEN tv ELSE g END DESC, public_username(uname)
      ) AS rn,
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
  WHERE r.rn <= LEAST(GREATEST(p_limit, 1), 200) OR r.id = r.me
  ORDER BY r.rk, public_username(r.uname)
$$;


CREATE TABLE public.invite_email_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inviter_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  recipient TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_invite_attempts_sender_time ON public.invite_email_attempts(inviter_id, created_at);
CREATE INDEX idx_invite_attempts_recipient_time ON public.invite_email_attempts(recipient, created_at);
ALTER TABLE public.invite_email_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.invite_email_attempts FROM anon, authenticated;
GRANT ALL ON public.invite_email_attempts TO service_role;

-- Called only by the authenticated website endpoint, after token validation.
CREATE FUNCTION public.reserve_invite_email(p_inviter UUID, p_email TEXT)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id UUID; v_email TEXT := lower(btrim(p_email));
BEGIN
  IF v_email IS NULL OR char_length(v_email) > 254 OR v_email NOT LIKE '%@%' THEN
    RAISE EXCEPTION 'Enter a valid email address' USING ERRCODE = 'P0001';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('invite-player:' || p_inviter::text, 0));
  PERFORM pg_advisory_xact_lock(hashtextextended('invite-email:' || v_email, 0));
  IF EXISTS (SELECT 1 FROM users WHERE id = p_inviter AND lower(email) = v_email) THEN
    RAISE EXCEPTION 'You cannot invite yourself' USING ERRCODE = 'P0001';
  END IF;
  IF (SELECT count(*) FROM invite_email_attempts
      WHERE inviter_id = p_inviter AND created_at > NOW() - INTERVAL '24 hours') >= 10 THEN
    RAISE EXCEPTION 'You can send 10 invites a day. Try again tomorrow.' USING ERRCODE = 'P0001';
  END IF;
  IF EXISTS (SELECT 1 FROM invite_email_attempts
      WHERE recipient = v_email AND created_at > NOW() - INTERVAL '24 hours') THEN
    RAISE EXCEPTION 'This address has already received an invite today.' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO invite_email_attempts(inviter_id, recipient) VALUES (p_inviter, v_email)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.reserve_invite_email(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_invite_email(UUID, TEXT) TO service_role;

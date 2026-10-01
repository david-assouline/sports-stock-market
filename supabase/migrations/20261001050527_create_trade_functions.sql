-- Server-authoritative trading.
--
-- Until now a trade was five separate writes made with the *user's own*
-- session (read balance, upsert holding, update balance, insert transaction).
-- That required RLS policies letting every user write their own balance,
-- holdings and transactions directly — so anyone with their session token
-- could set their balance to anything. It also wasn't atomic.
--
-- This migration is additive: it adds execute_buy / execute_sell, which do the
-- whole trade in one transaction as SECURITY DEFINER and are the only path the
-- mobile app (and, after the follow-up lockdown migration, the website) uses.
-- The follow-up migration removes the direct-write policies.
--
-- Also: the off-season switch moves from TypeScript (src/lib/config/sports.ts)
-- into sport_settings so the database can enforce it, and new players now start
-- with 1,000 Sporty Coins instead of 10,000.

-- ============================================================================
-- SPORT SETTINGS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.sport_settings (
  sport sport PRIMARY KEY,
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.sport_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view sport settings" ON public.sport_settings
  FOR SELECT USING (true);

CREATE TRIGGER update_sport_settings_updated_at BEFORE UPDATE ON public.sport_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Mirrors SPORT_CONFIGS.isActive at the time of writing (all four active).
INSERT INTO public.sport_settings (sport, is_active) VALUES
  ('NFL', true), ('NBA', true), ('NHL', true), ('MLB', true)
ON CONFLICT (sport) DO NOTHING;

-- ============================================================================
-- HELPERS
-- ============================================================================

-- "1,234.50 SC" — transaction descriptions never use dollars.
CREATE OR REPLACE FUNCTION public.format_sc(amount NUMERIC)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT to_char(amount, 'FM999,999,999,990.00') || ' SC'
$$;

-- ============================================================================
-- BUY
-- ============================================================================

CREATE OR REPLACE FUNCTION public.execute_buy(p_team_id UUID, p_quantity INTEGER)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_team teams%ROWTYPE;
  v_price NUMERIC;
  v_active BOOLEAN;
  v_balance NUMERIC;
  v_cost NUMERIC;
  v_new_balance NUMERIC;
  v_holding holdings%ROWTYPE;
  v_txn_id UUID;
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

  -- Buys into an off-season sport are blocked: prices stop refreshing, so
  -- they would be stale. Sells are never gated — holders can always exit.
  SELECT is_active INTO v_active FROM sport_settings WHERE sport = v_team.sport;
  IF NOT COALESCE(v_active, false) THEN
    RAISE EXCEPTION '% is between seasons. Trading reopens when the new season is priced.', v_team.sport
      USING ERRCODE = 'P0001', DETAIL = 'SPORT_INACTIVE';
  END IF;

  SELECT current_price INTO v_price FROM team_prices WHERE team_id = p_team_id;
  IF v_price IS NULL THEN
    RAISE EXCEPTION 'Team pricing data not found' USING ERRCODE = 'P0001', DETAIL = 'PRICE_NOT_FOUND';
  END IF;

  -- Lock the user's row so concurrent trades can't both spend the same balance.
  SELECT balance INTO v_balance FROM users WHERE id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0001', DETAIL = 'USER_NOT_FOUND';
  END IF;

  v_cost := round(v_price * p_quantity, 2);
  IF v_balance < v_cost THEN
    RAISE EXCEPTION 'Not enough Sporty Coins. You need % but have %.', format_sc(v_cost), format_sc(v_balance)
      USING ERRCODE = 'P0001', DETAIL = 'INSUFFICIENT_BALANCE';
  END IF;

  INSERT INTO holdings (user_id, team_id, sport, quantity, average_cost, total_cost)
  VALUES (v_user_id, p_team_id, v_team.sport, p_quantity, v_price, v_cost)
  ON CONFLICT (user_id, team_id) DO UPDATE SET
    quantity = holdings.quantity + EXCLUDED.quantity,
    total_cost = holdings.total_cost + EXCLUDED.total_cost,
    average_cost = round((holdings.total_cost + EXCLUDED.total_cost) / (holdings.quantity + EXCLUDED.quantity), 2),
    last_updated_at = NOW()
  RETURNING * INTO v_holding;

  v_new_balance := v_balance - v_cost;
  UPDATE users SET balance = v_new_balance, last_trade_at = NOW() WHERE id = v_user_id;

  INSERT INTO transactions (user_id, type, team_id, quantity, price_per_share, amount, balance_after, fee, description, status)
  VALUES (
    v_user_id, 'BUY', p_team_id, p_quantity, v_price, -v_cost, v_new_balance, 0,
    format('Bought %s shares of %s at %s', p_quantity, v_team.full_name, format_sc(v_price)),
    'COMPLETED'
  )
  RETURNING id INTO v_txn_id;

  RETURN jsonb_build_object(
    'transaction_id', v_txn_id,
    'price', v_price,
    'quantity', p_quantity,
    'amount', -v_cost,
    'balance_after', v_new_balance,
    'holding_quantity', v_holding.quantity,
    'holding_average_cost', v_holding.average_cost,
    'holding_total_cost', v_holding.total_cost
  );
END;
$$;

-- ============================================================================
-- SELL
-- ============================================================================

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
    'balance_after', v_new_balance,
    'holding_quantity', v_remaining,
    'holding_average_cost', CASE WHEN v_remaining > 0 THEN v_holding.average_cost END,
    'holding_total_cost', CASE WHEN v_remaining > 0 THEN v_holding.total_cost END
  );
END;
$$;

REVOKE ALL ON FUNCTION public.execute_buy(UUID, INTEGER) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.execute_sell(UUID, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.execute_buy(UUID, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.execute_sell(UUID, INTEGER) TO authenticated;

-- ============================================================================
-- STARTING BALANCE: 1,000 SC for new players (existing balances untouched)
-- ============================================================================

ALTER TABLE public.users ALTER COLUMN balance SET DEFAULT 1000;
ALTER TABLE public.users ALTER COLUMN deposits SET DEFAULT 1000;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _username TEXT;
BEGIN
  -- Use username from metadata if valid, otherwise generate one from email
  _username := NEW.raw_user_meta_data->>'username';

  IF _username IS NULL OR char_length(_username) < 3 THEN
    _username := 'user_'
      || substr(regexp_replace(split_part(NEW.email, '@', 1), '[^a-zA-Z0-9]', '', 'g'), 1, 10)
      || '_'
      || substr(NEW.id::text, 1, 6);
  END IF;

  INSERT INTO public.users (id, email, username, balance, deposits)
  VALUES (NEW.id, COALESCE(NEW.email, ''), _username, 1000, 1000)
  ON CONFLICT (id) DO NOTHING;  -- safe if callback also tries to insert

  RETURN NEW;
END;
$$;

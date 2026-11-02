-- The Shop: cosmetics bought with Sporty Coins (never with money). Spending
-- lowers the balance, so it lowers the portfolio and its rank like any cost.
-- Kinds: a frame (ring around the avatar), flair (a badge on the avatar),
-- an effect (the sale celebration) and a theme. A Season Pass is bought
-- once a season; its items unlock as the player completes weekly challenges.
CREATE TABLE public.cosmetic_passes (
  key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  starts_on DATE NOT NULL,
  ends_on DATE NOT NULL,
  price INTEGER NOT NULL CHECK (price > 0),
  CHECK (ends_on > starts_on)
);

CREATE TABLE public.cosmetics (
  key TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('frame', 'flair', 'effect', 'theme')),
  name TEXT NOT NULL,
  detail TEXT NOT NULL,
  -- Shop items have a price; pass items have a pass and the challenges needed.
  price INTEGER CHECK (price > 0),
  pass_key TEXT REFERENCES public.cosmetic_passes(key),
  pass_challenges INTEGER CHECK (pass_challenges > 0),
  sort INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT true,
  CHECK ((price IS NOT NULL) <> (pass_key IS NOT NULL)),
  CHECK ((pass_key IS NULL) = (pass_challenges IS NULL))
);

-- Bought items and passes (a pass is owned by its key, like an item).
CREATE TABLE public.user_cosmetics (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  bought_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  transaction_id UUID REFERENCES public.transactions(id),
  PRIMARY KEY (user_id, key)
);

ALTER TABLE public.users ADD COLUMN equipped JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.cosmetic_passes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cosmetics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_cosmetics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view passes" ON public.cosmetic_passes FOR SELECT USING (true);
CREATE POLICY "Anyone can view cosmetics" ON public.cosmetics FOR SELECT USING (true);
CREATE POLICY "Players see what they own" ON public.user_cosmetics
  FOR SELECT TO authenticated USING (user_id = auth.uid());

INSERT INTO public.cosmetic_passes (key, name, starts_on, ends_on, price) VALUES
  ('pass-winter-2027', 'Winter Pass', '2026-11-02', '2027-03-01', 250);

INSERT INTO public.cosmetics (key, kind, name, detail, price, pass_key, pass_challenges, sort) VALUES
  ('frame-gold', 'frame', 'Gold frame', 'A gold ring around your avatar', 250, NULL, NULL, 10),
  ('frame-team', 'frame', 'Team-color frame', 'A ring in your favorite team''s color', 150, NULL, NULL, 20),
  ('flair-crown', 'flair', 'Crown', 'A crown on your avatar', 200, NULL, NULL, 30),
  ('flair-ticker', 'flair', 'Ticker tag', 'Your favorite team''s ticker on your avatar', 100, NULL, NULL, 40),
  ('effect-gold', 'effect', 'Gold confetti', 'Gold confetti when you sell for a gain', 150, NULL, NULL, 50),
  ('effect-burst', 'effect', 'Big burst', 'Twice the confetti when you sell for a gain', 150, NULL, NULL, 60),
  ('theme-midnight', 'theme', 'Midnight', 'A true-black dark theme', 300, NULL, NULL, 70),
  ('pass-frame-ice', 'frame', 'Ice frame', 'Winter Pass, after 2 weekly challenges', NULL, 'pass-winter-2027', 2, 110),
  ('pass-flair-snow', 'flair', 'Snowflake', 'Winter Pass, after 5 weekly challenges', NULL, 'pass-winter-2027', 5, 120),
  ('pass-effect-snow', 'effect', 'Snowfall', 'Winter Pass, after 9 weekly challenges', NULL, 'pass-winter-2027', 9, 130),
  ('pass-frame-diamond', 'frame', 'Diamond frame', 'Winter Pass, after 14 weekly challenges', NULL, 'pass-winter-2027', 14, 140);

-- Weekly challenges a player completed inside a pass's dates.
CREATE OR REPLACE FUNCTION public.pass_progress(p_user UUID, p_pass TEXT)
RETURNS INTEGER LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT count(*)::int FROM game_progress gp JOIN cosmetic_passes cp ON cp.key = p_pass
  WHERE gp.user_id = p_user AND gp.completed_at IS NOT NULL
    AND gp.completed_at >= cp.starts_on AND gp.completed_at < cp.ends_on + 1
$$;

-- Whether a player may use a cosmetic: bought it, or holds its pass and has
-- done the challenges it needs.
CREATE OR REPLACE FUNCTION public.owns_cosmetic(p_user UUID, p_key TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM user_cosmetics uc WHERE uc.user_id = p_user AND uc.key = p_key)
    OR EXISTS (
      SELECT 1 FROM cosmetics c
      JOIN user_cosmetics uc ON uc.user_id = p_user AND uc.key = c.pass_key
      WHERE c.key = p_key AND pass_progress(p_user, c.pass_key) >= c.pass_challenges
    )
$$;

CREATE OR REPLACE FUNCTION public.get_shop()
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_me UUID := auth.uid(); v_pass cosmetic_passes%ROWTYPE; v_equipped JSONB; v_balance NUMERIC;
BEGIN
  IF v_me IS NULL THEN RAISE EXCEPTION 'Sign in to open the Shop.'; END IF;
  SELECT equipped, balance INTO v_equipped, v_balance FROM users WHERE id = v_me;
  SELECT * INTO v_pass FROM cosmetic_passes
  WHERE current_date BETWEEN starts_on AND ends_on ORDER BY starts_on DESC LIMIT 1;
  RETURN jsonb_build_object(
    'balance', v_balance,
    'equipped', v_equipped,
    'items', COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'key', c.key, 'kind', c.kind, 'name', c.name, 'detail', c.detail, 'price', c.price,
        'pass_challenges', c.pass_challenges,
        'owned', owns_cosmetic(v_me, c.key),
        'equipped', v_equipped ->> c.kind = c.key
      ) ORDER BY c.sort)
      FROM cosmetics c
      WHERE c.active AND (c.pass_key IS NULL OR c.pass_key = v_pass.key)), '[]'::jsonb),
    'pass', CASE WHEN v_pass.key IS NULL THEN NULL ELSE jsonb_build_object(
      'key', v_pass.key, 'name', v_pass.name, 'ends_on', v_pass.ends_on, 'price', v_pass.price,
      'owned', EXISTS (SELECT 1 FROM user_cosmetics WHERE user_id = v_me AND key = v_pass.key),
      'progress', pass_progress(v_me, v_pass.key)
    ) END
  );
END;
$$;

-- Buys a shop item or the current pass: one transaction that takes the coins,
-- records a PURCHASE and grants it. Refuses what's owned or unaffordable.
CREATE OR REPLACE FUNCTION public.buy_cosmetic(p_key TEXT)
RETURNS NUMERIC LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_me UUID := auth.uid(); v_name TEXT; v_price INTEGER; v_balance NUMERIC; v_tx UUID;
BEGIN
  IF v_me IS NULL THEN RAISE EXCEPTION 'Sign in to buy from the Shop.'; END IF;
  SELECT name, price INTO v_name, v_price FROM cosmetics WHERE key = p_key AND active AND price IS NOT NULL;
  IF NOT FOUND THEN
    SELECT name, price INTO v_name, v_price FROM cosmetic_passes
    WHERE key = p_key AND current_date BETWEEN starts_on AND ends_on;
  END IF;
  IF v_price IS NULL THEN RAISE EXCEPTION 'That item is not for sale.'; END IF;
  SELECT balance INTO v_balance FROM users WHERE id = v_me FOR UPDATE;
  IF EXISTS (SELECT 1 FROM user_cosmetics WHERE user_id = v_me AND key = p_key) THEN
    RAISE EXCEPTION 'You already own that.';
  END IF;
  IF v_balance < v_price THEN RAISE EXCEPTION 'Not enough Sporty Coins for that.'; END IF;
  UPDATE users SET balance = balance - v_price WHERE id = v_me RETURNING balance INTO v_balance;
  INSERT INTO transactions (user_id, type, amount, balance_after, fee, description, status)
  VALUES (v_me, 'PURCHASE', -v_price, v_balance, 0, 'Shop: ' || v_name, 'COMPLETED')
  RETURNING id INTO v_tx;
  INSERT INTO user_cosmetics (user_id, key, transaction_id) VALUES (v_me, p_key, v_tx);
  RETURN v_balance;
END;
$$;

-- Wears an owned cosmetic in its slot, or empties the slot (p_key NULL).
CREATE OR REPLACE FUNCTION public.equip_cosmetic(p_kind TEXT, p_key TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_me UUID := auth.uid(); v_equipped JSONB;
BEGIN
  IF v_me IS NULL THEN RAISE EXCEPTION 'Sign in to change your look.'; END IF;
  IF p_kind NOT IN ('frame', 'flair', 'effect', 'theme') THEN RAISE EXCEPTION 'Unknown slot.'; END IF;
  IF p_key IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM cosmetics WHERE key = p_key AND kind = p_kind) THEN
      RAISE EXCEPTION 'That doesn''t go there.';
    END IF;
    IF NOT owns_cosmetic(v_me, p_key) THEN RAISE EXCEPTION 'Unlock that first.'; END IF;
  END IF;
  UPDATE users SET equipped = CASE WHEN p_key IS NULL THEN equipped - p_kind
      ELSE equipped || jsonb_build_object(p_kind, p_key) END
  WHERE id = v_me RETURNING equipped INTO v_equipped;
  RETURN v_equipped;
END;
$$;

-- Frames and flair other players wear (with their favorite team's color and
-- ticker for the team-color frame and the ticker tag). Effects and themes
-- are private, so they're not here.
CREATE OR REPLACE FUNCTION public.get_player_cosmetics(p_user_ids UUID[])
RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(jsonb_object_agg(u.id, jsonb_build_object(
    'frame', u.equipped ->> 'frame',
    'flair', u.equipped ->> 'flair',
    'color', t.color,
    'ticker', t.team_abbreviation
  )), '{}'::jsonb)
  FROM users u LEFT JOIN teams t ON t.id = u.favorite_team_id
  WHERE u.id = ANY(p_user_ids[1:200])
    AND (u.equipped ? 'frame' OR u.equipped ? 'flair')
$$;

REVOKE ALL ON FUNCTION public.pass_progress(UUID, TEXT), public.owns_cosmetic(UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_shop(), public.buy_cosmetic(TEXT), public.equip_cosmetic(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_player_cosmetics(UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shop(), public.buy_cosmetic(TEXT), public.equip_cosmetic(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_player_cosmetics(UUID[]) TO anon, authenticated;

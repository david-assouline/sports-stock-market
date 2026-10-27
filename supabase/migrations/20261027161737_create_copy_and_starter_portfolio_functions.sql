-- Copy a player's portfolio, or build a starter portfolio, as ONE atomic order.
--
-- Every share is bought through execute_buy (same lock, season, price floor,
-- size and balance rules as a normal trade) inside this single transaction,
-- under the buyer's users-row lock. Any rejected leg rolls the whole order
-- back, so the app never has to loop over separate orders or guess which ones
-- landed (lesson 2026-10-02: never retry an unknown trade outcome).
--
-- Both public functions take p_preview: true returns the plan without locking
-- or writing anything, so the preview and the order share one planner.

-- Teams a player can buy right now (mirrors execute_buy's checks, plus no
-- season payout in flight for that sport).
CREATE FUNCTION public.portfolio_buyable_teams()
RETURNS TABLE (team_id uuid, price numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT t.id, tp.current_price
  FROM teams t
  JOIN team_prices tp ON tp.team_id = t.id
  JOIN sport_settings ss ON ss.sport = t.sport
  WHERE NOT t.is_locked AND ss.is_active AND tp.current_price >= 0.50
    AND NOT EXISTS (
      SELECT 1 FROM season_payouts sp
      WHERE sp.sport = t.sport AND sp.status = 'PENDING'
    )
$$;

-- Spread a budget across weighted teams in whole shares. Floors each target,
-- then hands the leftover out one share at a time to the teams furthest below
-- their target. Unbuyable teams are dropped and the rest renormalized.
CREATE FUNCTION public.portfolio_plan_buys(p_weights jsonb, p_budget numeric)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  r record;
  v_ids uuid[] := '{}';
  v_prices numeric[] := '{}';
  v_qty integer[] := '{}';
  v_left numeric := p_budget;
  v_legs jsonb;
  v_spend numeric;
  i integer;
BEGIN
  FOR r IN
    WITH w AS (
      SELECT x.team_id, sum(x.weight) AS weight
      FROM jsonb_to_recordset(p_weights) AS x(team_id uuid, weight numeric)
      WHERE x.team_id IS NOT NULL AND x.weight > 0
      GROUP BY x.team_id
    ), e AS (
      SELECT w.team_id, b.price, w.weight / sum(w.weight) OVER () AS share
      FROM w JOIN portfolio_buyable_teams() b ON b.team_id = w.team_id
    )
    SELECT e.team_id, e.price,
      floor(p_budget * e.share / e.price)::integer AS qty,
      p_budget * e.share - floor(p_budget * e.share / e.price) * e.price AS rem
    FROM e
    ORDER BY rem DESC, e.team_id
  LOOP
    v_ids := v_ids || r.team_id;
    v_prices := v_prices || r.price;
    v_qty := v_qty || r.qty;
    v_left := v_left - r.qty * r.price;
  END LOOP;

  FOR i IN 1 .. coalesce(array_length(v_ids, 1), 0) LOOP
    IF v_prices[i] <= v_left THEN
      v_qty[i] := v_qty[i] + 1;
      v_left := v_left - v_prices[i];
    END IF;
  END LOOP;

  SELECT
    coalesce(jsonb_agg(jsonb_build_object(
      'team_id', t.id, 'full_name', t.full_name, 'team_name', t.team_name,
      'ticker', t.team_abbreviation, 'sport', t.sport, 'color', t.color,
      'secondary_color', t.secondary_color,
      'price', p.price, 'quantity', p.qty, 'cost', p.price * p.qty
    ) ORDER BY p.price * p.qty DESC, t.id), '[]'::jsonb),
    coalesce(sum(p.price * p.qty), 0)
  INTO v_legs, v_spend
  FROM unnest(v_ids, v_prices, v_qty) AS p(team_id, price, qty)
  JOIN teams t ON t.id = p.team_id
  WHERE p.qty > 0;

  RETURN jsonb_build_object('legs', v_legs, 'spend', v_spend);
END;
$$;

-- Shared order path: validate the budget, lock the buyer, plan, then either
-- return the preview or buy every leg through execute_buy.
CREATE FUNCTION public.portfolio_order(
  p_weights jsonb,
  p_budget numeric,
  p_preview boolean,
  p_context jsonb
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_balance numeric;
  v_plan jsonb;
  v_leg record;
  v_left integer;
  v_chunk integer;
  v_res jsonb;
  v_first boolean;
  v_spent numeric := 0;
  v_after numeric;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to trade' USING ERRCODE = 'P0001', DETAIL = 'NOT_AUTHENTICATED';
  END IF;
  IF p_budget IS NULL OR p_budget < 1 OR p_budget <> round(p_budget, 2) THEN
    RAISE EXCEPTION 'Pick an amount of at least 1 Sporty Coin.' USING ERRCODE = 'P0001', DETAIL = 'INVALID_BUDGET';
  END IF;

  IF coalesce(p_preview, true) THEN
    SELECT balance INTO v_balance FROM users WHERE id = v_me;
  ELSE
    -- Same row lock execute_buy takes, held for the whole order.
    SELECT balance INTO v_balance FROM users WHERE id = v_me FOR UPDATE;
  END IF;
  IF v_balance IS NULL THEN
    RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0001', DETAIL = 'USER_NOT_FOUND';
  END IF;
  IF p_budget > v_balance THEN
    RAISE EXCEPTION 'You have % to spend.', format_sc(v_balance)
      USING ERRCODE = 'P0001', DETAIL = 'INSUFFICIENT_BALANCE';
  END IF;

  v_plan := portfolio_plan_buys(p_weights, p_budget);
  IF jsonb_array_length(v_plan -> 'legs') = 0 THEN
    RAISE EXCEPTION 'That amount doesn''t buy a full share here. Try more coins.'
      USING ERRCODE = 'P0001', DETAIL = 'BUDGET_TOO_SMALL';
  END IF;

  IF coalesce(p_preview, true) THEN
    RETURN p_context || jsonb_build_object(
      'status', 'PREVIEW',
      'legs', v_plan -> 'legs',
      'spent', v_plan -> 'spend',
      'balance_after', v_balance - (v_plan ->> 'spend')::numeric
    );
  END IF;

  FOR v_leg IN
    SELECT x.team_id, x.quantity
    FROM jsonb_to_recordset(v_plan -> 'legs') AS x(team_id uuid, quantity integer)
  LOOP
    v_left := v_leg.quantity;
    WHILE v_left > 0 LOOP
      v_chunk := least(v_left, 500);
      v_res := execute_buy(v_leg.team_id, v_chunk);
      v_first := coalesce(v_first, (v_res ->> 'is_first_trade')::boolean);
      v_spent := v_spent + abs((v_res ->> 'amount')::numeric);
      v_after := (v_res ->> 'balance_after')::numeric;
      v_left := v_left - v_chunk;
    END LOOP;
  END LOOP;

  -- A price that moved between planning and buying must not overspend.
  IF v_spent > p_budget THEN
    RAISE EXCEPTION 'Prices just moved. Check the preview and try again.'
      USING ERRCODE = 'P0001', DETAIL = 'PRICE_CHANGED';
  END IF;

  RETURN p_context || jsonb_build_object(
    'status', 'BOUGHT',
    'legs', v_plan -> 'legs',
    'spent', v_spent,
    'balance_after', v_after,
    'is_first_trade', coalesce(v_first, false)
  );
END;
$$;

-- Buy the source player's current team mix (top 10 buyable positions by
-- value), scaled to p_budget. House accounts and yourself can't be copied.
CREATE FUNCTION public.copy_portfolio(
  p_source_user uuid,
  p_budget numeric,
  p_preview boolean DEFAULT false
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_username text;
  v_weights jsonb;
  v_held integer;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to trade' USING ERRCODE = 'P0001', DETAIL = 'NOT_AUTHENTICATED';
  END IF;
  IF p_source_user IS NULL OR p_source_user = v_me THEN
    RAISE EXCEPTION 'You can''t copy your own portfolio.' USING ERRCODE = 'P0001', DETAIL = 'CANNOT_COPY_SELF';
  END IF;
  SELECT public_username(username) INTO v_username FROM users WHERE id = p_source_user;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Player not found' USING ERRCODE = 'P0001', DETAIL = 'PLAYER_NOT_FOUND';
  END IF;
  IF EXISTS (SELECT 1 FROM house_accounts WHERE user_id = p_source_user)
    OR EXISTS (
      SELECT 1 FROM player_blocks b
      WHERE (b.blocker_id = v_me AND b.blocked_id = p_source_user)
         OR (b.blocker_id = p_source_user AND b.blocked_id = v_me)
    ) THEN
    RAISE EXCEPTION 'This portfolio can''t be copied.' USING ERRCODE = 'P0001', DETAIL = 'SOURCE_NOT_COPYABLE';
  END IF;

  SELECT count(*) INTO v_held FROM holdings WHERE user_id = p_source_user AND quantity > 0;

  SELECT coalesce(jsonb_agg(jsonb_build_object('team_id', x.team_id, 'weight', x.value)), '[]'::jsonb)
  INTO v_weights
  FROM (
    SELECT h.team_id, h.quantity * b.price AS value
    FROM holdings h
    JOIN portfolio_buyable_teams() b ON b.team_id = h.team_id
    WHERE h.user_id = p_source_user AND h.quantity > 0
    ORDER BY h.quantity * b.price DESC, h.team_id
    LIMIT 10
  ) x;

  IF jsonb_array_length(v_weights) = 0 THEN
    RAISE EXCEPTION 'None of their teams can be bought right now.'
      USING ERRCODE = 'P0001', DETAIL = 'NOTHING_TO_COPY';
  END IF;

  RETURN portfolio_order(v_weights, p_budget, p_preview, jsonb_build_object(
    'source_user_id', p_source_user,
    'source_username', v_username,
    'source_team_count', v_held
  ));
END;
$$;

-- Starter portfolio: the player's favorite team (40%) plus 3 teams from other
-- sports (4 when there's no buyable favorite), one per sport before repeating.
-- Picks prefer mid-priced teams (skip each sport's long shots and top
-- favorites) that players actually hold and trade, and are a stable
-- pseudo-random choice per player per day so the preview matches the order.
CREATE FUNCTION public.starter_portfolio(
  p_budget numeric,
  p_preview boolean DEFAULT false
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_day text := ((now() AT TIME ZONE 'America/Toronto')::date)::text;
  v_fav uuid;
  v_fav_sport text;
  v_others uuid[];
  v_weights jsonb;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to trade' USING ERRCODE = 'P0001', DETAIL = 'NOT_AUTHENTICATED';
  END IF;

  SELECT u.favorite_team_id, t.sport::text INTO v_fav, v_fav_sport
  FROM users u
  JOIN portfolio_buyable_teams() b ON b.team_id = u.favorite_team_id
  JOIN teams t ON t.id = u.favorite_team_id
  WHERE u.id = v_me;

  WITH buyable AS (
    SELECT b.team_id, b.price, t.sport::text AS sport
    FROM portfolio_buyable_teams() b JOIN teams t ON t.id = b.team_id
    WHERE b.team_id IS DISTINCT FROM v_fav
  ), banded AS (
    SELECT x.*,
      percent_rank() OVER (PARTITION BY x.sport ORDER BY x.price) AS pr,
      count(*) OVER (PARTITION BY x.sport) AS n
    FROM buyable x
  ), active AS (
    SELECT m.*,
      (SELECT count(*) FROM holdings h WHERE h.team_id = m.team_id)
      + (SELECT count(*) FROM transactions tx
         WHERE tx.team_id = m.team_id AND tx.type IN ('BUY', 'SELL')
           AND tx.status = 'COMPLETED' AND tx.created_at > now() - interval '14 days')
      AS activity
    FROM banded m
    WHERE m.n < 5 OR m.pr BETWEEN 0.25 AND 0.9
  ), liquid AS (
    SELECT a.*, row_number() OVER (PARTITION BY a.sport ORDER BY a.activity DESC, a.team_id) AS liq
    FROM active a
  ), picks AS (
    SELECT l.team_id, l.sport,
      row_number() OVER (PARTITION BY l.sport ORDER BY md5(v_me::text || l.team_id::text || v_day)) AS pick
    FROM liquid l
    WHERE l.liq <= 5
  )
  SELECT array_agg(team_id) INTO v_others FROM (
    SELECT p.team_id FROM picks p
    ORDER BY p.pick, (p.sport = v_fav_sport) NULLS FIRST, md5(v_me::text || p.sport || v_day)
    LIMIT CASE WHEN v_fav IS NULL THEN 4 ELSE 3 END
  ) s;

  SELECT coalesce(jsonb_agg(w), '[]'::jsonb) INTO v_weights FROM (
    SELECT jsonb_build_object('team_id', v_fav, 'weight', 0.4) AS w WHERE v_fav IS NOT NULL
    UNION ALL
    SELECT jsonb_build_object('team_id', o,
      'weight', CASE WHEN v_fav IS NULL THEN 1.0 ELSE 0.6 END / cardinality(v_others))
    FROM unnest(coalesce(v_others, '{}')) AS o
  ) s;

  IF jsonb_array_length(v_weights) = 0 THEN
    RAISE EXCEPTION 'No teams can be bought right now. Try again after the games.'
      USING ERRCODE = 'P0001', DETAIL = 'NOTHING_TO_BUY';
  END IF;

  RETURN portfolio_order(v_weights, p_budget, p_preview,
    jsonb_build_object('favorite_team_id', v_fav));
END;
$$;

REVOKE ALL ON FUNCTION public.portfolio_buyable_teams() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.portfolio_plan_buys(jsonb, numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.portfolio_order(jsonb, numeric, boolean, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.copy_portfolio(uuid, numeric, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.starter_portfolio(numeric, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.copy_portfolio(uuid, numeric, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.starter_portfolio(numeric, boolean) TO authenticated;

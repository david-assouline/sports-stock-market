-- Bounded public game summaries. Private account fields never leave these RPCs.
-- Matching activity reads have a time/type index; holders can use quantity order.
CREATE INDEX idx_transactions_market_activity
  ON public.transactions(created_at DESC, id DESC)
  WHERE type IN ('BUY', 'SELL') AND status = 'COMPLETED';
CREATE INDEX idx_holdings_team_top_quantity
  ON public.holdings(team_id, quantity DESC, user_id);

CREATE FUNCTION public.get_market_activity(
  p_limit integer DEFAULT 5,
  p_offset integer DEFAULT 0,
  p_scope text DEFAULT 'everyone'
)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_limit integer := least(greatest(coalesce(p_limit, 5), 1), 25);
  v_offset integer := least(greatest(coalesce(p_offset, 0), 0), 1000);
  v_result jsonb;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'Sign in to view market activity.' USING ERRCODE = 'P0001';
  END IF;
  IF p_scope IS NULL OR p_scope NOT IN ('everyone', 'following') THEN
    RAISE EXCEPTION 'Choose everyone or following.' USING ERRCODE = 'P0001';
  END IF;

  WITH eligible AS (
    SELECT tx.id, tx.type, tx.user_id, tx.team_id, tx.quantity,
      tx.price_per_share, tx.amount, tx.created_at,
      u.username, u.avatar_key,
      row_number() OVER (
        PARTITION BY tx.user_id, tx.team_id, tx.type,
          date_trunc('hour', tx.created_at AT TIME ZONE 'UTC')
        ORDER BY abs(tx.amount) DESC, tx.created_at DESC, tx.id DESC
      ) AS within_hour
    FROM public.transactions tx
    JOIN public.users u ON u.id = tx.user_id
    JOIN auth.users au ON au.id = u.id
    WHERE tx.type IN ('BUY', 'SELL') AND tx.status = 'COMPLETED'
      AND tx.quantity > 0 AND tx.price_per_share IS NOT NULL
      AND tx.created_at >= now() - interval '30 days'
      AND coalesce(au.raw_app_meta_data ->> 'test_account', '') <> 'native_e2e'
      AND NOT EXISTS (
        SELECT 1 FROM public.player_blocks b
        WHERE (b.blocker_id = v_me AND b.blocked_id = u.id)
           OR (b.blocker_id = u.id AND b.blocked_id = v_me)
      )
      AND (p_scope = 'everyone' OR EXISTS (
        SELECT 1 FROM public.follows f
        WHERE f.follower_id = v_me AND f.followee_id = u.id
      ))
  ), page AS (
    SELECT e.*, t.team_name, t.full_name, t.team_abbreviation, t.sport, t.color
    FROM eligible e
    JOIN public.teams t ON t.id = e.team_id
    WHERE e.within_hour = 1
    ORDER BY e.created_at DESC, e.id DESC
    LIMIT v_limit + 1 OFFSET v_offset
  ), numbered AS (
    SELECT p.*, row_number() OVER (ORDER BY p.created_at DESC, p.id DESC) AS n
    FROM page p
  )
  SELECT jsonb_build_object(
    'items', coalesce(jsonb_agg(jsonb_build_object(
      'id', id, 'type', type, 'user_id', user_id,
      'username', public.public_username(username), 'avatar_key', avatar_key,
      'team_id', team_id, 'team_name', team_name, 'full_name', full_name,
      'ticker', team_abbreviation, 'league', sport, 'color', color,
      'quantity', quantity, 'price', price_per_share,
      'amount', abs(amount), 'created_at', created_at
    ) ORDER BY created_at DESC, id DESC) FILTER (WHERE n <= v_limit), '[]'::jsonb),
    'has_more', count(*) > v_limit
  ) INTO v_result FROM numbered;
  RETURN v_result;
END;
$$;
REVOKE ALL ON FUNCTION public.get_market_activity(integer, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_market_activity(integer, integer, text) TO authenticated;

CREATE FUNCTION public.get_team_top_holders(p_team_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  WITH top_holders AS (
    SELECT h.user_id, u.username, u.avatar_key, h.quantity, h.average_cost,
      h.total_cost, tp.current_price,
      round(h.quantity * tp.current_price, 2) AS value
    FROM public.holdings h
    JOIN public.users u ON u.id = h.user_id
    JOIN auth.users au ON au.id = u.id
    JOIN public.team_prices tp ON tp.team_id = h.team_id
    WHERE h.team_id = p_team_id AND h.quantity > 0
      AND coalesce(au.raw_app_meta_data ->> 'test_account', '') <> 'native_e2e'
      AND NOT EXISTS (
        SELECT 1 FROM public.player_blocks b
        WHERE (b.blocker_id = auth.uid() AND b.blocked_id = u.id)
           OR (b.blocker_id = u.id AND b.blocked_id = auth.uid())
      )
    ORDER BY h.quantity DESC, h.user_id
    LIMIT 5
  ), ranked AS (
    SELECT t.*, row_number() OVER (ORDER BY quantity DESC, user_id) AS rank
    FROM top_holders t
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'rank', rank, 'user_id', user_id,
    'username', public.public_username(username), 'avatar_key', avatar_key,
    'quantity', quantity, 'average_cost', average_cost, 'total_cost', total_cost,
    'price', current_price, 'value', value,
    'gain_pct', CASE WHEN total_cost > 0 THEN round((value - total_cost) / total_cost * 100, 2) END
  ) ORDER BY rank), '[]'::jsonb)
  FROM ranked;
$$;
REVOKE ALL ON FUNCTION public.get_team_top_holders(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_team_top_holders(uuid) TO anon, authenticated;

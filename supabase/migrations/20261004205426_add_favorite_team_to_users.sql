-- Players may pick a favorite team (optional). Its colors personalize the app later.
ALTER TABLE public.users
  ADD COLUMN favorite_team_id UUID NULL REFERENCES public.teams(id) ON DELETE SET NULL;
CREATE INDEX idx_users_favorite_team_id ON public.users(favorite_team_id) WHERE favorite_team_id IS NOT NULL;
-- Writes go through set_favorite_team() like username/avatar go through
-- update_player_account(); no column UPDATE grant for authenticated.

CREATE OR REPLACE FUNCTION public.get_account_profile()
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to view your account'; END IF;
  RETURN (SELECT jsonb_build_object('id',id,'username',username,'avatar_key',avatar_key,
    'onboarded_at',onboarded_at,'balance',balance,'favorite_team_id',favorite_team_id)
    FROM users WHERE id=auth.uid());
END;
$$;

-- NULL clears the favorite team.
CREATE FUNCTION public.set_favorite_team(p_team_id UUID)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to edit your account' USING ERRCODE='P0001'; END IF;
  IF p_team_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM teams WHERE id=p_team_id) THEN
    RAISE EXCEPTION 'Choose an available team.' USING ERRCODE='P0001';
  END IF;
  UPDATE users SET favorite_team_id=p_team_id WHERE id=auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Account profile not found'; END IF;
  RETURN get_account_profile();
END;
$$;
REVOKE ALL ON FUNCTION public.set_favorite_team(UUID) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.set_favorite_team(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_player_profile(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    'avatar_key',v_user.avatar_key,
    'favorite_team_id',v_user.favorite_team_id,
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
        'average_cost', h.average_cost,
        'total_cost', h.total_cost,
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
          'id', tx.id,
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
$function$;

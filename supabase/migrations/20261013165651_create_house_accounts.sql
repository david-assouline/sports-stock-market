-- House accounts: owner-run accounts that trade at market prices so Market
-- Activity stays lively. By owner decision (2026-10-13) they are treated like
-- any player everywhere: feed, profiles, leaderboards, top holders, digest.
-- Membership is server-only (RLS with no policies); removing every house
-- account is DELETE FROM auth.users for these ids.
CREATE TABLE public.house_accounts (
  user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.house_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.house_accounts FROM PUBLIC, anon, authenticated;

-- Trade as a house account through the exact player trade functions (same
-- price, lock, season, floor, size and balance rules), by acting as that user
-- for this one statement. Service role only, and only for house accounts.
CREATE FUNCTION public.execute_house_trade(p_user_id UUID, p_team_id UUID, p_side TEXT, p_quantity INTEGER)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Service role required';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM house_accounts WHERE user_id = p_user_id) THEN
    RAISE EXCEPTION 'Not a house account';
  END IF;
  IF p_side NOT IN ('buy', 'sell') THEN
    RAISE EXCEPTION 'Side must be buy or sell';
  END IF;
  PERFORM set_config('request.jwt.claim.sub', p_user_id::text, true);
  PERFORM set_config('request.jwt.claims',
    jsonb_build_object('sub', p_user_id, 'role', 'authenticated')::text, true);
  IF p_side = 'buy' THEN
    RETURN execute_buy(p_team_id, p_quantity);
  END IF;
  RETURN execute_sell(p_team_id, p_quantity);
END;
$$;
REVOKE ALL ON FUNCTION public.execute_house_trade(UUID, UUID, TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.execute_house_trade(UUID, UUID, TEXT, INTEGER) TO service_role;

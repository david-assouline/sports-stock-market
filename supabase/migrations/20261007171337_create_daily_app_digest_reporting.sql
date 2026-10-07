-- One private delivery record per Toronto reporting day. A lease supports retries
-- without concurrent jobs sending the same day's report.
CREATE TABLE public.daily_app_digest_deliveries (
  report_day DATE PRIMARY KEY,
  attempt_id UUID NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'SENT', 'FAILED')),
  lease_expires_at TIMESTAMPTZ NOT NULL,
  email_id TEXT,
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.daily_app_digest_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.daily_app_digest_deliveries FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.daily_app_digest_deliveries TO service_role;
CREATE INDEX idx_daily_app_digest_delivery_lease
  ON public.daily_app_digest_deliveries (lease_expires_at)
  WHERE status = 'PENDING';
CREATE TRIGGER update_daily_app_digest_deliveries_updated_at
  BEFORE UPDATE ON public.daily_app_digest_deliveries
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Aggregate only: no account identifiers, emails or usernames leave this RPC.
-- Date bounds are supplied by the caller as Toronto midnights converted to UTC.
CREATE FUNCTION public.get_daily_app_digest(p_start TIMESTAMPTZ, p_end TIMESTAMPTZ)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE result JSONB;
BEGIN
  IF p_start IS NULL OR p_end IS NULL OR NOT isfinite(p_start) OR NOT isfinite(p_end)
      OR p_end <= p_start OR p_end - p_start > interval '48 hours' THEN
    RAISE EXCEPTION 'Supply an ordered reporting interval of at most 48 hours.'
      USING ERRCODE = '22023';
  END IF;

  WITH players AS MATERIALIZED (
    SELECT u.id, u.created_at, u.onboarded_at, u.has_completed_first_trade
    FROM public.users u JOIN auth.users a ON a.id = u.id
    WHERE coalesce(a.raw_app_meta_data ->> 'test_account', '') <> 'native_e2e'
      AND lower(coalesce(a.email, '')) NOT LIKE 'sporty-e2e%'
      AND lower(u.email) NOT LIKE 'sporty-e2e%'
  ), accounts AS (
    SELECT count(*) FILTER (WHERE created_at >= p_start AND created_at < p_end) AS new_accounts,
      count(*) FILTER (WHERE onboarded_at >= p_start AND onboarded_at < p_end) AS registrations,
      count(*) AS total_accounts,
      count(*) FILTER (WHERE onboarded_at IS NOT NULL) AS total_registered_accounts,
      count(*) FILTER (WHERE has_completed_first_trade) AS total_traders
    FROM players
  ), trades AS (
    SELECT count(*) FILTER (WHERE t.type = 'BUY') AS buys,
      count(*) FILTER (WHERE t.type = 'SELL') AS sells,
      count(DISTINCT t.user_id) AS traders,
      coalesce(sum(t.quantity), 0) AS shares_traded,
      coalesce(sum(abs(t.amount)), 0) AS trade_volume
    FROM public.transactions t JOIN players p ON p.id = t.user_id
    WHERE t.type IN ('BUY', 'SELL') AND t.status = 'COMPLETED'
      AND t.created_at >= p_start AND t.created_at < p_end
  ), referrals AS (
    SELECT count(*) FILTER (WHERE r.created_at >= p_start AND r.created_at < p_end) AS referrals_redeemed,
      count(*) FILTER (WHERE r.status = 'COMPLETED' AND r.completed_at >= p_start AND r.completed_at < p_end) AS referrals_completed,
      coalesce(sum(2 * r.bonus) FILTER (WHERE r.status = 'COMPLETED' AND r.completed_at >= p_start AND r.completed_at < p_end), 0) AS referral_bonus_coins
    FROM public.referrals r
    JOIN players inviter ON inviter.id = r.referrer_id
    JOIN players invited ON invited.id = r.referred_id
    WHERE (r.created_at >= p_start AND r.created_at < p_end)
       OR (r.status = 'COMPLETED' AND r.completed_at >= p_start AND r.completed_at < p_end)
  ), opens AS (
    SELECT count(DISTINCT v.user_id) AS daily_open_players
    FROM public.game_visits v JOIN players p ON p.id = v.user_id
    WHERE v.created_at >= p_start AND v.created_at < p_end
  ), rewards AS (
    SELECT count(*) FILTER (WHERE r.share_value IS NOT NULL) AS daily_shares,
      coalesce(sum(r.share_value), 0) AS share_value,
      coalesce(sum(r.amount) FILTER (WHERE r.share IS NULL), 0) AS fallback_coin_rewards
    FROM public.game_rewards r JOIN players p ON p.id = r.user_id
    WHERE r.kind = 'daily' AND r.created_at >= p_start AND r.created_at < p_end
  )
  SELECT to_jsonb(accounts) || to_jsonb(trades) || to_jsonb(referrals)
    || to_jsonb(opens) || to_jsonb(rewards)
  INTO result FROM accounts CROSS JOIN trades CROSS JOIN referrals CROSS JOIN opens CROSS JOIN rewards;
  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.get_daily_app_digest(TIMESTAMPTZ, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_daily_app_digest(TIMESTAMPTZ, TIMESTAMPTZ) TO service_role;

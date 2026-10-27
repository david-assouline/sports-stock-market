-- Re-issue of 20261027161120, which was recorded as applied on the hosted
-- database while its file was still empty (a concurrent db push), so none of
-- it ran. Written to be safe whether or not that earlier file ever ran.
-- Per-sport health of the update-prices cron. Baseball prices froze for a week
-- (2026-10-20..27) while every run logged an error nobody saw. The cron keeps
-- one row per sport so it can alert the owner once a sport has failed (or its
-- futures market has been closed) on consecutive runs, without emailing on
-- every 4-hourly run. Written only by the cron with the service role.
CREATE TABLE IF NOT EXISTS public.pricing_sport_health (
  sport sport PRIMARY KEY,
  status TEXT NOT NULL CHECK (status IN ('ok', 'failed', 'market_closed')),
  consecutive_failures INTEGER NOT NULL DEFAULT 0
    CHECK (consecutive_failures >= 0),
  first_failed_at TIMESTAMPTZ,
  last_detail TEXT,
  last_alerted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK ((status = 'ok') = (consecutive_failures = 0)),
  CHECK ((status = 'ok') = (first_failed_at IS NULL))
);

-- Server-only, like house_accounts: RLS on with no policies, no client grants.
-- The primary key is the only lookup, so no further index is needed.
ALTER TABLE public.pricing_sport_health ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pricing_sport_health FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS update_pricing_sport_health_updated_at
  ON public.pricing_sport_health;
CREATE TRIGGER update_pricing_sport_health_updated_at
  BEFORE UPDATE ON public.pricing_sport_health
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

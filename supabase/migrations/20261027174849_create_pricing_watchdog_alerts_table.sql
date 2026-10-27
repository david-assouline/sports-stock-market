-- Open alerts from the pricing watchdog (/api/cron/pricing-watchdog). It
-- checks hourly, separately from update-prices, that every active sport's
-- listed teams were repriced in the last 12 hours, and that a sport whose
-- futures market has gone has its season payout recorded. One row per open
-- issue remembers when the owner was last emailed, so an issue repeats at
-- most daily instead of hourly; the row is deleted once the issue clears.
-- Written only by the cron with the service role.
CREATE TABLE IF NOT EXISTS public.pricing_watchdog_alerts (
  sport sport NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('stale', 'payout_due')),
  first_seen_at TIMESTAMPTZ NOT NULL,
  last_alerted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (sport, kind)
);

-- Server-only, like pricing_sport_health: RLS on with no policies, no client
-- grants. The primary key covers every lookup.
ALTER TABLE public.pricing_watchdog_alerts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pricing_watchdog_alerts FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS update_pricing_watchdog_alerts_updated_at
  ON public.pricing_watchdog_alerts;
CREATE TRIGGER update_pricing_watchdog_alerts_updated_at
  BEFORE UPDATE ON public.pricing_watchdog_alerts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

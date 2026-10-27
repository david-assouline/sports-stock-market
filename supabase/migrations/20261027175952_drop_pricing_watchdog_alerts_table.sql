-- The pricing watchdog no longer sends its own hourly email: its findings go
-- in the owner's daily summary instead, which is once a day by nature. The
-- dedupe table from 20261027174849 was never written to; drop it.
DROP TABLE IF EXISTS public.pricing_watchdog_alerts;

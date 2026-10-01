-- Fix: every UPDATE on holdings failed with
--   record "new" has no field "updated_at"
-- because 001_initial_schema attached update_updated_at_column() to holdings,
-- whose timestamp column is last_updated_at. Adding to an existing position or
-- partially selling (both UPDATEs) therefore always errored; only first buys
-- (INSERT) and full sells (DELETE) worked.

CREATE OR REPLACE FUNCTION public.update_last_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.last_updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS update_holdings_updated_at ON public.holdings;

CREATE TRIGGER update_holdings_last_updated_at BEFORE UPDATE ON public.holdings
  FOR EACH ROW EXECUTE FUNCTION public.update_last_updated_at_column();

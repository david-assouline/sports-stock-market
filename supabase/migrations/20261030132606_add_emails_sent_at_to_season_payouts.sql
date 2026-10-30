-- When the championship payout email went out for a run. Set once, after the
-- last batch is accepted by Resend; a run with it set is never emailed again.
ALTER TABLE public.season_payouts ADD COLUMN emails_sent_at TIMESTAMPTZ;

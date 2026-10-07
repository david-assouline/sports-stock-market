-- Freeze the rendered message before contacting Resend. Uncertain deliveries can
-- then reuse both the idempotency key and the exact same message body on retry.
ALTER TABLE public.daily_app_digest_deliveries ADD COLUMN payload JSONB;
-- Existing service-role-only grants, RLS, lease index and updated_at trigger apply.

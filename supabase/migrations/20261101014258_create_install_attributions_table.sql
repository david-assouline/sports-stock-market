-- Where an account's install came from. Android reports the Play install
-- referrer (website installs carry utm_source=sportystocks.com); iOS has no
-- referrer, so App Store campaigns stay in App Store Connect. Kept out of
-- public.users, which other players can read. Service role reads it; players
-- write only their own row, once, through record_install_referrer.
CREATE TABLE public.install_attributions (
  user_id uuid PRIMARY KEY REFERENCES public.users (id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('android')),
  referrer text NOT NULL CHECK (char_length(referrer) <= 500),
  utm_source text GENERATED ALWAYS AS (
    nullif(substring(referrer FROM '(?:^|&)utm_source=([^&]*)'), '')
  ) STORED,
  recorded_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.install_attributions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.install_attributions FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.install_attributions TO service_role;

CREATE INDEX install_attributions_utm_source_idx
  ON public.install_attributions (utm_source);

-- The first report wins; later installs on other devices don't overwrite it.
CREATE OR REPLACE FUNCTION public.record_install_referrer(p_referrer text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
  cleaned text := left(btrim(coalesce(p_referrer, '')), 500);
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Sign in first.' USING ERRCODE = 'P0001';
  END IF;
  IF cleaned = '' THEN
    RETURN;
  END IF;
  INSERT INTO public.install_attributions (user_id, platform, referrer)
  SELECT uid, 'android', cleaned
  WHERE EXISTS (SELECT 1 FROM public.users WHERE id = uid)
  ON CONFLICT (user_id) DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.record_install_referrer(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_install_referrer(text) TO authenticated, service_role;

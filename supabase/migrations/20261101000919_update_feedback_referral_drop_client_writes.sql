-- Players write feedback only through /api/feedback, which validates and
-- rate-limits, then inserts with the service role. This direct-insert policy
-- let a signed-in client skip both.
DROP POLICY IF EXISTS "Users can insert feedback" ON public.feedback;

-- Referral invitations are written only by server code with the service role
-- (whose own policy stays). No client inserts or updates them, so these
-- leftover write policies only widened what a signed-in client could do. The
-- read-own policy stays.
DROP POLICY IF EXISTS "Users can insert own referral invitations"
  ON public.referral_invitations;
DROP POLICY IF EXISTS "Users can update own referral invitations"
  ON public.referral_invitations;

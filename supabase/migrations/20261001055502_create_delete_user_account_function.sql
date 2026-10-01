-- Account deletion (App Store guideline 5.1.1(v) and Google Play's deletion
-- requirement). Called by POST /api/account/delete with the service role after
-- the caller's JWT has been verified. One transaction:
--   * clears references that would block the delete (users.referred_by and
--     referral_invitations.referred_user_id are ON DELETE NO ACTION),
--   * removes the user from other players' follower lists,
--   * deletes the auth user, which cascades to public.users, holdings,
--     transactions, portfolio_history and the user's referral invitations.
-- Feedback rows keep their text with user_id set to NULL (existing FK rule).

CREATE OR REPLACE FUNCTION public.delete_user_account(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'user id required';
  END IF;

  UPDATE users SET referred_by = NULL WHERE referred_by = p_user_id;
  UPDATE referral_invitations SET referred_user_id = NULL WHERE referred_user_id = p_user_id;

  UPDATE users
  SET
    followers = array_remove(followers, p_user_id::text),
    following = array_remove(following, p_user_id::text)
  WHERE p_user_id::text = ANY (followers) OR p_user_id::text = ANY (following);

  DELETE FROM auth.users WHERE id = p_user_id;
  DELETE FROM users WHERE id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_user_account(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_user_account(UUID) TO service_role;

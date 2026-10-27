-- Whether the profile should offer "Copy portfolio" for this player. Mirrors
-- copy_portfolio's source guards (not yourself, not a house account, no block
-- either way) so house accounts are never suggested as someone to copy.
CREATE FUNCTION public.can_copy_portfolio(p_source_user uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND p_source_user IS NOT NULL
    AND p_source_user <> auth.uid()
    AND EXISTS (SELECT 1 FROM users WHERE id = p_source_user)
    AND NOT EXISTS (SELECT 1 FROM house_accounts WHERE user_id = p_source_user)
    AND NOT EXISTS (
      SELECT 1 FROM player_blocks b
      WHERE (b.blocker_id = auth.uid() AND b.blocked_id = p_source_user)
         OR (b.blocker_id = p_source_user AND b.blocked_id = auth.uid())
    )
$$;

REVOKE ALL ON FUNCTION public.can_copy_portfolio(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_copy_portfolio(uuid) TO authenticated;

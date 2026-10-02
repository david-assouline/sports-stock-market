-- Public marketing board uses the same weekly scoring as the app, with a fixed
-- ten-row cap and no account identifiers, emails or auth metadata.
CREATE FUNCTION public.get_public_leaderboard()
RETURNS TABLE(rank BIGINT, username TEXT, total_value NUMERIC, gain_pct NUMERIC)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT board.rank, board.username, board.total_value, board.gain_pct
  FROM public.get_leaderboard(10, 'week', 'everyone') board
  ORDER BY board.rank, board.username
  LIMIT 10
$$;
REVOKE ALL ON FUNCTION public.get_public_leaderboard() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_leaderboard() TO anon, authenticated;

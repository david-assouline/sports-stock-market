-- Avatars no longer wear team colors (owner call, 2026-10-05), so the
-- lookup added in 20261005001541 has no callers.
DROP FUNCTION IF EXISTS public.get_player_favorite_teams(UUID[]);

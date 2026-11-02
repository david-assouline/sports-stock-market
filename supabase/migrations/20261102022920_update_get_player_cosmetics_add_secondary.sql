-- The team-color frame needs the team's second color too: a black or white
-- primary disappears against the app's dark or light background.
CREATE OR REPLACE FUNCTION public.get_player_cosmetics(p_user_ids UUID[])
RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(jsonb_object_agg(u.id, jsonb_build_object(
    'frame', u.equipped ->> 'frame',
    'flair', u.equipped ->> 'flair',
    'color', t.color,
    'secondary', t.secondary_color,
    'ticker', t.team_abbreviation
  )), '{}'::jsonb)
  FROM users u LEFT JOIN teams t ON t.id = u.favorite_team_id
  WHERE u.id = ANY(p_user_ids[1:200])
    AND (u.equipped ? 'frame' OR u.equipped ? 'flair')
$$;

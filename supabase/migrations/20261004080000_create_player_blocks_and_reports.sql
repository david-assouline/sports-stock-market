-- Player safety for App Store guideline 1.2 (user-generated content):
-- players can block and report each other, and usernames are screened.
-- Usernames are the only free text players publish, so they are what we filter.

-- Blocks -----------------------------------------------------------------
CREATE TABLE public.player_blocks (
  blocker_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
CREATE INDEX idx_player_blocks_blocked ON public.player_blocks(blocked_id);

ALTER TABLE public.player_blocks ENABLE ROW LEVEL SECURITY;
-- Only the blocker can see their own list; a blocked player is never told.
CREATE POLICY "Players see who they blocked" ON public.player_blocks
  FOR SELECT TO authenticated USING (blocker_id = auth.uid());
CREATE POLICY "Players unblock as themselves" ON public.player_blocks
  FOR DELETE TO authenticated USING (blocker_id = auth.uid());
-- Inserts go through block_player() so follows are cleared in the same step.
GRANT SELECT, DELETE ON public.player_blocks TO authenticated;

CREATE FUNCTION public.block_player(p_user_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to block players' USING ERRCODE='P0001'; END IF;
  IF p_user_id IS NULL OR p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'You can''t block yourself.' USING ERRCODE='P0001';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'Player not found.' USING ERRCODE='P0001';
  END IF;
  INSERT INTO player_blocks (blocker_id, blocked_id) VALUES (auth.uid(), p_user_id)
    ON CONFLICT DO NOTHING;
  DELETE FROM follows
    WHERE (follower_id = auth.uid() AND followee_id = p_user_id)
       OR (follower_id = p_user_id AND followee_id = auth.uid());
END;
$$;
REVOKE ALL ON FUNCTION public.block_player(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.block_player(UUID) TO authenticated;

-- Neither side of a block can (re)follow the other, whichever path inserts.
-- Skipping the row instead of raising keeps referral redemption working.
CREATE FUNCTION public.skip_blocked_follow()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM player_blocks
    WHERE (blocker_id = NEW.follower_id AND blocked_id = NEW.followee_id)
       OR (blocker_id = NEW.followee_id AND blocked_id = NEW.follower_id)
  ) THEN
    RETURN NULL;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER follows_skip_blocked BEFORE INSERT ON public.follows
  FOR EACH ROW EXECUTE FUNCTION public.skip_blocked_follow();

-- Reports ----------------------------------------------------------------
-- Written only by /api/report (service role), which also emails the admin.
CREATE TABLE public.player_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  reported_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  reported_username TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('username', 'harassment', 'cheating', 'other')),
  details TEXT CHECK (char_length(details) <= 500),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'actioned', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_player_reports_open ON public.player_reports(created_at) WHERE status = 'open';
CREATE INDEX idx_player_reports_reporter ON public.player_reports(reporter_id, created_at);
ALTER TABLE public.player_reports ENABLE ROW LEVEL SECURITY;
-- No policies: players can neither read nor write reports directly.

-- Username screening -------------------------------------------------------
-- Matches on the letters only, so separators can't sneak a word through.
-- Kept to unambiguous terms; short words like "ass" would block real names.
CREATE FUNCTION public.is_blocked_username(p_username TEXT)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE AS $$
  SELECT regexp_replace(lower(coalesce(p_username, '')), '[^a-z]', '', 'g') ~
    '(fuck|shit|cunt|nigg|fagg|faggot|retard|whore|slut|bitch|nazi|hitler|porn|pussy|penis|vagina|dildo|wank)'
$$;

CREATE OR REPLACE FUNCTION public.update_player_account(p_username TEXT,p_avatar_key TEXT DEFAULT 'initials')
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to edit your account' USING ERRCODE='P0001'; END IF;
  IF p_username IS NULL OR btrim(p_username) !~ '^[A-Za-z0-9_.-]{3,20}$' THEN
    RAISE EXCEPTION 'Use 3–20 letters, numbers, dots, underscores or hyphens for your username.' USING ERRCODE='P0001';
  END IF;
  IF is_blocked_username(p_username) THEN
    RAISE EXCEPTION 'That username isn''t allowed. Try another.' USING ERRCODE='P0001';
  END IF;
  IF p_avatar_key IS NULL OR p_avatar_key NOT IN ('initials','hockey','football','soccer','basketball','baseball','racing','star','flame') THEN
    RAISE EXCEPTION 'Choose an available avatar.' USING ERRCODE='P0001';
  END IF;
  UPDATE users SET username=btrim(p_username),avatar_key=p_avatar_key,
    onboarded_at=COALESCE(onboarded_at,now()) WHERE id=auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Account profile not found'; END IF;
  RETURN get_account_profile();
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'That username is taken. Try another.' USING ERRCODE='P0001';
END;
$$;

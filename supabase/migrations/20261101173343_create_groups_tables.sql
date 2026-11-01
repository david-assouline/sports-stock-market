-- Private groups: a player creates a group, shares its 8-character code at
-- sportystocks.com/i/CODE (6 characters is a friend invite), and members are
-- ranked by % change since they joined, or this week. Always "Groups" in the
-- UI, never "leagues". Writes go through the RPCs below.
CREATE TABLE public.groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 3 AND 30),
  code TEXT NOT NULL UNIQUE CHECK (code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$'),
  owner_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_groups_owner ON public.groups(owner_id);

CREATE TABLE public.group_members (
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Portfolio value at join: the base for "since joining".
  base_value NUMERIC(14,2) NOT NULL,
  PRIMARY KEY (group_id, user_id)
);
CREATE INDEX idx_group_members_user ON public.group_members(user_id);

ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;

-- SECURITY DEFINER so the policies below don't recurse into group_members.
CREATE OR REPLACE FUNCTION public.is_group_member(p_group UUID)
 RETURNS BOOLEAN
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM group_members WHERE group_id = p_group AND user_id = auth.uid())
$function$;
REVOKE ALL ON FUNCTION public.is_group_member(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_group_member(UUID) TO authenticated;

CREATE POLICY "Members read their groups" ON public.groups
  FOR SELECT TO authenticated USING (is_group_member(id));
CREATE POLICY "Members read their groups' members" ON public.group_members
  FOR SELECT TO authenticated USING (is_group_member(group_id));

-- A player's portfolio value now (balance + holdings at current prices).
CREATE OR REPLACE FUNCTION public.portfolio_value_now(p_user UUID)
 RETURNS NUMERIC
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT u.balance + COALESCE((
    SELECT SUM(h.quantity * tp.current_price)
    FROM holdings h JOIN team_prices tp ON tp.team_id = h.team_id
    WHERE h.user_id = p_user), 0)
  FROM users u WHERE u.id = p_user
$function$;
REVOKE ALL ON FUNCTION public.portfolio_value_now(UUID) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.gen_group_code()
 RETURNS TEXT
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE v_code TEXT;
BEGIN
  LOOP
    SELECT string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789',
      floor(random() * 31)::int + 1, 1), '')
    INTO v_code FROM generate_series(1, 8);
    EXIT WHEN NOT EXISTS (SELECT 1 FROM groups WHERE code = v_code);
  END LOOP;
  RETURN v_code;
END;
$function$;
REVOKE ALL ON FUNCTION public.gen_group_code() FROM PUBLIC, anon, authenticated;

-- Trimmed, single-spaced, 3-30 letters, numbers, spaces and ' & . -; no
-- blocked words (the same list as usernames).
CREATE OR REPLACE FUNCTION public.clean_group_name(p_name TEXT)
 RETURNS TEXT
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
DECLARE v_name TEXT := regexp_replace(btrim(COALESCE(p_name, '')), '\s+', ' ', 'g');
BEGIN
  IF v_name !~ '^[A-Za-z0-9][A-Za-z0-9 ''&.-]{1,28}[A-Za-z0-9.]$' THEN
    RAISE EXCEPTION 'Use 3–30 letters, numbers and spaces for the name.' USING ERRCODE='P0001';
  END IF;
  IF is_blocked_username(v_name) THEN
    RAISE EXCEPTION 'That name isn''t allowed. Try another.' USING ERRCODE='P0001';
  END IF;
  RETURN v_name;
END;
$function$;
REVOKE ALL ON FUNCTION public.clean_group_name(TEXT) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.create_group(p_name TEXT)
 RETURNS JSONB
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid UUID := auth.uid(); v_name TEXT; v_id UUID; v_code TEXT;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  v_name := clean_group_name(p_name);
  PERFORM 1 FROM users WHERE id = uid FOR UPDATE;
  IF (SELECT count(*) FROM group_members WHERE user_id = uid) >= 10 THEN
    RAISE EXCEPTION 'You can be in up to 10 groups.' USING ERRCODE='P0001';
  END IF;
  v_code := gen_group_code();
  INSERT INTO groups(name, code, owner_id) VALUES (v_name, v_code, uid) RETURNING id INTO v_id;
  INSERT INTO group_members(group_id, user_id, base_value)
  VALUES (v_id, uid, portfolio_value_now(uid));
  RETURN jsonb_build_object('id', v_id, 'code', v_code, 'name', v_name);
END;
$function$;

CREATE OR REPLACE FUNCTION public.join_group(p_code TEXT)
 RETURNS JSONB
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid UUID := auth.uid(); g groups%ROWTYPE;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  SELECT * INTO g FROM groups WHERE code = upper(btrim(COALESCE(p_code, ''))) FOR UPDATE;
  IF g.id IS NULL THEN RAISE EXCEPTION 'That group code doesn''t exist.' USING ERRCODE='P0001'; END IF;
  IF EXISTS (SELECT 1 FROM group_members WHERE group_id = g.id AND user_id = uid) THEN
    RETURN jsonb_build_object('id', g.id, 'name', g.name, 'joined', false);
  END IF;
  PERFORM 1 FROM users WHERE id = uid FOR UPDATE;
  IF (SELECT count(*) FROM group_members WHERE user_id = uid) >= 10 THEN
    RAISE EXCEPTION 'You can be in up to 10 groups.' USING ERRCODE='P0001';
  END IF;
  IF (SELECT count(*) FROM group_members WHERE group_id = g.id) >= 50 THEN
    RAISE EXCEPTION 'That group is full.' USING ERRCODE='P0001';
  END IF;
  INSERT INTO group_members(group_id, user_id, base_value)
  VALUES (g.id, uid, portfolio_value_now(uid));
  RETURN jsonb_build_object('id', g.id, 'name', g.name, 'joined', true);
END;
$function$;

-- Leaving hands the group to the longest-standing member; the last member
-- leaving deletes it.
CREATE OR REPLACE FUNCTION public.leave_group(p_group UUID)
 RETURNS JSONB
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid UUID := auth.uid(); v_owner UUID; v_next UUID;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  SELECT owner_id INTO v_owner FROM groups WHERE id = p_group FOR UPDATE;
  DELETE FROM group_members WHERE group_id = p_group AND user_id = uid;
  IF NOT FOUND THEN RETURN jsonb_build_object('left', false); END IF;
  SELECT user_id INTO v_next FROM group_members WHERE group_id = p_group
  ORDER BY joined_at, user_id LIMIT 1;
  IF v_next IS NULL THEN
    DELETE FROM groups WHERE id = p_group;
  ELSIF v_owner = uid THEN
    UPDATE groups SET owner_id = v_next WHERE id = p_group;
  END IF;
  RETURN jsonb_build_object('left', true);
END;
$function$;

CREATE OR REPLACE FUNCTION public.remove_group_member(p_group UUID, p_user UUID)
 RETURNS JSONB
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid UUID := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  IF NOT EXISTS (SELECT 1 FROM groups WHERE id = p_group AND owner_id = uid) THEN
    RAISE EXCEPTION 'Only the group''s owner can remove members.' USING ERRCODE='P0001';
  END IF;
  IF p_user = uid THEN RAISE EXCEPTION 'Leave the group instead.' USING ERRCODE='P0001'; END IF;
  DELETE FROM group_members WHERE group_id = p_group AND user_id = p_user;
  RETURN jsonb_build_object('removed', FOUND);
END;
$function$;

CREATE OR REPLACE FUNCTION public.rename_group(p_group UUID, p_name TEXT)
 RETURNS JSONB
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid UUID := auth.uid(); v_name TEXT;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  v_name := clean_group_name(p_name);
  UPDATE groups SET name = v_name WHERE id = p_group AND owner_id = uid;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only the group''s owner can rename it.' USING ERRCODE='P0001';
  END IF;
  RETURN jsonb_build_object('name', v_name);
END;
$function$;

-- One group's standings for a member: % since each member joined, and this
-- week's % with get_leaderboard's weekly base (latest snapshot at or before
-- Monday 00:00 New York, else the first after it, else deposits).
CREATE OR REPLACE FUNCTION public.get_group(p_group UUID)
 RETURNS JSONB
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  uid UUID := auth.uid();
  g groups%ROWTYPE;
  v_week TIMESTAMPTZ :=
    date_trunc('week', NOW() AT TIME ZONE 'America/New_York') AT TIME ZONE 'America/New_York';
  v_members JSONB;
BEGIN
  IF uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM group_members WHERE group_id = p_group AND user_id = uid) THEN
    RAISE EXCEPTION 'You''re not in this group.' USING ERRCODE='P0001';
  END IF;
  SELECT * INTO g FROM groups WHERE id = p_group;

  WITH m AS (
    SELECT gm.user_id, gm.joined_at, gm.base_value, u.username, u.deposits,
      portfolio_value_now(gm.user_id) AS tv
    FROM group_members gm JOIN users u ON u.id = gm.user_id
    WHERE gm.group_id = p_group
  ), scored AS (
    SELECT m.*,
      CASE WHEN m.base_value > 0
        THEN round((m.tv - m.base_value) / m.base_value * 100, 2) ELSE 0 END AS since,
      COALESCE(
        (SELECT ph.total_value FROM portfolio_history ph
          WHERE ph.user_id = m.user_id AND ph.snapshot_at <= v_week
          ORDER BY ph.snapshot_at DESC LIMIT 1),
        (SELECT ph.total_value FROM portfolio_history ph
          WHERE ph.user_id = m.user_id AND ph.snapshot_at > v_week AND ph.snapshot_at <= NOW()
          ORDER BY ph.snapshot_at ASC LIMIT 1),
        m.deposits) AS week_base
    FROM m
  )
  SELECT jsonb_agg(jsonb_build_object(
      'user_id', s.user_id,
      'username', public_username(s.username),
      'joined_at', s.joined_at,
      'total_value', round(s.tv, 2),
      'gain_since_join', s.since,
      'gain_week', CASE WHEN s.week_base > 0
        THEN round((s.tv - s.week_base) / s.week_base * 100, 2) ELSE 0 END,
      'is_me', s.user_id = uid,
      'is_owner', s.user_id = g.owner_id
    ) ORDER BY s.since DESC, public_username(s.username))
  INTO v_members FROM scored s;

  RETURN jsonb_build_object(
    'id', g.id, 'name', g.name, 'code', g.code,
    'is_owner', g.owner_id = uid, 'created_at', g.created_at,
    'members', COALESCE(v_members, '[]'::jsonb));
END;
$function$;

-- The player's groups with their own standing since joining.
CREATE OR REPLACE FUNCTION public.get_my_groups()
 RETURNS JSONB
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid UUID := auth.uid(); v JSONB;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  WITH mine AS (
    SELECT g.id, g.name, g.created_at FROM groups g
    JOIN group_members gm ON gm.group_id = g.id AND gm.user_id = uid
  ), scored AS (
    SELECT gm.group_id, gm.user_id,
      CASE WHEN gm.base_value > 0
        THEN (portfolio_value_now(gm.user_id) - gm.base_value) / gm.base_value ELSE 0 END AS since
    FROM group_members gm WHERE gm.group_id IN (SELECT id FROM mine)
  ), ranked AS (
    SELECT group_id, user_id, since,
      RANK() OVER (PARTITION BY group_id ORDER BY since DESC) AS rk,
      count(*) OVER (PARTITION BY group_id) AS n
    FROM scored
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'id', mi.id, 'name', mi.name, 'members', r.n, 'my_rank', r.rk,
      'my_gain', round(r.since * 100, 2)
    ) ORDER BY mi.created_at), '[]'::jsonb)
  INTO v
  FROM mine mi JOIN ranked r ON r.group_id = mi.id AND r.user_id = uid;
  RETURN v;
END;
$function$;

-- For the website's /i/CODE page: the name and size only.
CREATE OR REPLACE FUNCTION public.get_group_invite(p_code TEXT)
 RETURNS JSONB
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT jsonb_build_object('name', g.name,
    'members', (SELECT count(*) FROM group_members gm WHERE gm.group_id = g.id))
  FROM groups g WHERE g.code = upper(btrim(COALESCE(p_code, '')))
$function$;

REVOKE ALL ON FUNCTION public.create_group(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.join_group(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.leave_group(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.remove_group_member(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rename_group(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_group(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_groups() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_group(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_group(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_group(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_group_member(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rename_group(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_group(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_groups() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_group_invite(TEXT) TO anon, authenticated;

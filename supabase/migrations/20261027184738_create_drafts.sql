-- Daily Draft: five quick spins, pick one team from each, see how they do
-- over the next 24 hours. Bragging only: nothing touches holdings, balances
-- or the ledger.
--
-- One draft per player (signed in) or install/browser token (guest) per
-- New York day. start_draft draws the five spins server-side and stores
-- them, so asking again returns the same spins (no rerolls). Each spin is
-- three teams from one random sport, one per price band within that sport:
-- favorite (top third by price), middle, long shot (bottom third). The pool
-- is gift_pool_teams(): unlocked, priced at least 0.50 SC, sport active and
-- in season, no payout pending.
--
-- pick_draft records one pick per spin, in order, at the team's current
-- price; the fifth pick submits. A pick's return runs from its price at the
-- pick to its price 24 hours later (live until then). The draft's score is
-- the equal-weight average. Settlement is lazy: get_draft settles every due
-- draft of that day before reading, and ranks a settled draft against the
-- day's other settled drafts (a live one against the day's drafts so far).
--
-- Price at a moment: team_prices holds the price in effect since
-- last_updated; each update first writes the outgoing price to
-- team_price_history with its old last_updated. So the price at T is the
-- current price if last_updated <= T, else the newest history row at or
-- before T. Once T has passed this never changes.
--
-- Abuse limits for guests: 10 new drafts per network per day (hashed first
-- X-Forwarded-For hop) and 2000 per hour overall.

CREATE TABLE public.drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  day DATE NOT NULL,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  token UUID,
  client_key TEXT NOT NULL,
  -- [{"sport":"NHL","teams":[favorite,middle,long shot]}] × 5, team ids.
  spins JSONB NOT NULL,
  picks UUID[] NOT NULL DEFAULT '{}',
  pick_prices NUMERIC[] NOT NULL DEFAULT '{}',
  pick_times TIMESTAMPTZ[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  -- Fraction (0.05 = +5%), set once every pick has run its 24 hours.
  final_return NUMERIC,
  settled_at TIMESTAMPTZ,
  CONSTRAINT drafts_owner CHECK (user_id IS NOT NULL OR token IS NOT NULL),
  CONSTRAINT drafts_spins CHECK (jsonb_typeof(spins)='array' AND jsonb_array_length(spins)=5),
  CONSTRAINT drafts_picks CHECK (cardinality(picks)<=5 AND cardinality(picks)=cardinality(pick_prices)
    AND cardinality(picks)=cardinality(pick_times)),
  CONSTRAINT drafts_submitted CHECK ((submitted_at IS NULL)=(cardinality(picks)<5))
);
CREATE UNIQUE INDEX drafts_user_day_key ON public.drafts(user_id,day) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX drafts_token_day_key ON public.drafts(token,day) WHERE token IS NOT NULL;
CREATE INDEX drafts_day_submitted_idx ON public.drafts(day) WHERE submitted_at IS NOT NULL;
CREATE INDEX drafts_client_idx ON public.drafts(client_key,created_at);
CREATE INDEX drafts_created_idx ON public.drafts(created_at);
-- No policies: only the functions below read or write it.
ALTER TABLE public.drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.drafts FROM anon,authenticated;

-- The draft day: today's date in New York.
CREATE OR REPLACE FUNCTION public.draft_today()
RETURNS DATE LANGUAGE sql STABLE SET search_path=public AS $$
  SELECT (NOW() AT TIME ZONE 'America/New_York')::date
$$;

CREATE OR REPLACE FUNCTION public.draft_price_at(p_team UUID,p_at TIMESTAMPTZ)
RETURNS NUMERIC LANGUAGE sql STABLE SET search_path=public AS $$
  SELECT CASE WHEN tp.last_updated<=p_at THEN tp.current_price
    ELSE COALESCE((SELECT h.price FROM team_price_history h
      WHERE h.team_id=p_team AND h.timestamp<=p_at ORDER BY h.timestamp DESC LIMIT 1),tp.current_price) END
  FROM team_prices tp WHERE tp.team_id=p_team
$$;

-- Equal-weight return of the picks so far at current prices (fraction).
CREATE OR REPLACE FUNCTION public.draft_live_return(p_picks UUID[],p_prices NUMERIC[])
RETURNS NUMERIC LANGUAGE sql STABLE SET search_path=public AS $$
  SELECT avg(tp.current_price/x.pp-1)
  FROM unnest(p_picks,p_prices) AS x(team,pp) JOIN team_prices tp ON tp.team_id=x.team
  WHERE x.pp>0
$$;

-- Settles every submitted draft of the day whose 24 hours are up.
CREATE OR REPLACE FUNCTION public.draft_settle(p_day DATE)
RETURNS VOID LANGUAGE sql SET search_path=public AS $$
  UPDATE drafts d SET settled_at=NOW(),final_return=COALESCE((
    SELECT avg(draft_price_at(x.team,x.at+INTERVAL '24 hours')/x.pp-1)
    FROM unnest(d.picks,d.pick_prices,d.pick_times) AS x(team,pp,at) WHERE x.pp>0),0)
  WHERE d.day=p_day AND d.submitted_at IS NOT NULL AND d.settled_at IS NULL
    AND d.submitted_at+INTERVAL '24 hours'<=NOW()
$$;

-- Five spins from the current pool, as stored on the draft. Teams don't
-- repeat across spins while the sport has enough of them.
CREATE OR REPLACE FUNCTION public.draft_draw_spins()
RETURNS JSONB LANGUAGE plpgsql VOLATILE SET search_path=public AS $$
DECLARE pool JSONB; spins JSONB:='[]'::jsonb; used UUID[]:='{}'; pick_sport TEXT; trio UUID[]; one UUID; band INT;
BEGIN
  SELECT jsonb_agg(jsonb_build_object('id',p.team_id,'sport',p.sport,'band',p.band)) INTO pool
  FROM (SELECT g.team_id,g.sport::text AS sport,
      ntile(3) OVER (PARTITION BY g.sport ORDER BY g.price DESC,g.team_id) AS band,
      count(*) OVER (PARTITION BY g.sport) AS n
    FROM gift_pool_teams() g) p
  WHERE p.n>=3;
  IF pool IS NULL THEN
    RAISE EXCEPTION 'The draft is resting until games are back. Check back soon.' USING ERRCODE='P0001';
  END IF;
  FOR i IN 1..5 LOOP
    SELECT s.sport INTO pick_sport FROM (SELECT DISTINCT x->>'sport' AS sport FROM jsonb_array_elements(pool) x) s
    ORDER BY random() LIMIT 1;
    trio:='{}';
    FOR b IN 1..3 LOOP
      band:=b;
      SELECT (x->>'id')::uuid INTO one FROM jsonb_array_elements(pool) x
      WHERE x->>'sport'=pick_sport AND (x->>'band')::int=band
      ORDER BY ((x->>'id')::uuid=ANY(used)),random() LIMIT 1;
      trio:=trio||one;
    END LOOP;
    used:=used||trio;
    spins:=spins||jsonb_build_array(jsonb_build_object('sport',pick_sport,'teams',to_jsonb(trio)));
  END LOOP;
  RETURN spins;
END;
$$;

CREATE OR REPLACE FUNCTION public.draft_team_json(p_team UUID,p_band INT DEFAULT NULL)
RETURNS JSONB LANGUAGE sql STABLE SET search_path=public AS $$
  SELECT jsonb_build_object('teamId',t.id,'ticker',t.team_abbreviation,'name',t.team_name,
    'fullName',t.full_name,'sport',t.sport,'color',t.color,'secondary',t.secondary_color,
    'price',tp.current_price)
    ||CASE WHEN p_band IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('band',
      CASE p_band WHEN 1 THEN 'favorite' WHEN 2 THEN 'middle' ELSE 'longshot' END) END
  FROM teams t JOIN team_prices tp ON tp.team_id=t.id WHERE t.id=p_team
$$;

-- What the player sees while drafting: the spins (with live prices), picks
-- so far, and the newest earlier finished draft.
CREATE OR REPLACE FUNCTION public.draft_state(p_draft public.drafts)
RETURNS JSONB LANGUAGE sql STABLE SET search_path=public AS $$
  SELECT jsonb_build_object('id',p_draft.id,'day',p_draft.day,
    'submitted',p_draft.submitted_at IS NOT NULL,
    'picks',to_jsonb(p_draft.picks),
    'spins',(SELECT jsonb_agg(jsonb_build_object('sport',s.spin->>'sport','teams',
        (SELECT jsonb_agg(draft_team_json((t.id #>> '{}')::uuid,t.n::int) ORDER BY t.n)
         FROM jsonb_array_elements(s.spin->'teams') WITH ORDINALITY AS t(id,n))) ORDER BY s.n)
      FROM jsonb_array_elements(p_draft.spins) WITH ORDINALITY AS s(spin,n)),
    'previousId',(SELECT d.id FROM drafts d WHERE d.day<p_draft.day AND d.submitted_at IS NOT NULL
      AND ((p_draft.user_id IS NOT NULL AND d.user_id=p_draft.user_id)
        OR (p_draft.token IS NOT NULL AND d.token=p_draft.token))
      ORDER BY d.day DESC LIMIT 1))
$$;

-- Today's draft for this player or token, drawn on first ask. Signed-in
-- players can pass their install token to bring today's guest draft along.
CREATE OR REPLACE FUNCTION public.start_draft(p_token UUID DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid(); today DATE:=draft_today(); d drafts%ROWTYPE; ip TEXT; client TEXT;
BEGIN
  -- An account still being set up plays as a guest.
  IF uid IS NOT NULL AND NOT EXISTS(SELECT 1 FROM users WHERE id=uid) THEN uid:=NULL; END IF;
  IF uid IS NULL AND p_token IS NULL THEN RAISE EXCEPTION 'Missing token.' USING ERRCODE='P0001'; END IF;
  IF uid IS NOT NULL THEN
    SELECT * INTO d FROM drafts WHERE user_id=uid AND day=today;
    IF NOT FOUND AND p_token IS NOT NULL THEN
      UPDATE drafts SET user_id=uid WHERE token=p_token AND day=today AND user_id IS NULL RETURNING * INTO d;
    END IF;
  ELSE
    SELECT * INTO d FROM drafts WHERE token=p_token AND day=today;
  END IF;
  IF d.id IS NOT NULL THEN RETURN draft_state(d); END IF;

  ip:=btrim(split_part(COALESCE(current_setting('request.headers',true)::json->>'x-forwarded-for',''),',',1));
  client:=md5('draft:'||ip);
  IF uid IS NULL THEN
    IF ip<>'' AND (SELECT count(*) FROM drafts WHERE client_key=client AND user_id IS NULL
        AND created_at>NOW()-INTERVAL '1 day')>=10 THEN
      RAISE EXCEPTION 'Too many drafts from this network today. Try again tomorrow.' USING ERRCODE='P0001';
    END IF;
    IF (SELECT count(*) FROM drafts WHERE user_id IS NULL AND created_at>NOW()-INTERVAL '1 hour')>=2000 THEN
      RAISE EXCEPTION 'The draft is busy right now. Try again soon.' USING ERRCODE='P0001';
    END IF;
    -- Unfinished guest drafts are of no use to anyone after a week.
    DELETE FROM drafts WHERE submitted_at IS NULL AND user_id IS NULL AND day<today-7;
  END IF;

  -- A double tap races here; the unique index keeps one and both get it.
  IF uid IS NOT NULL THEN
    INSERT INTO drafts(day,user_id,client_key,spins) VALUES(today,uid,client,draft_draw_spins())
    ON CONFLICT (user_id,day) WHERE user_id IS NOT NULL DO NOTHING;
    SELECT * INTO d FROM drafts WHERE user_id=uid AND day=today;
  ELSE
    INSERT INTO drafts(day,token,client_key,spins) VALUES(today,p_token,client,draft_draw_spins())
    ON CONFLICT (token,day) WHERE token IS NOT NULL DO NOTHING;
    SELECT * INTO d FROM drafts WHERE token=p_token AND day=today;
  END IF;
  RETURN draft_state(d);
END;
$$;

-- Picks spin p_spin (1-5, in order) at the team's current price. Repeating
-- a pick already made is a no-op; the fifth pick submits the draft.
CREATE OR REPLACE FUNCTION public.pick_draft(p_id UUID,p_token UUID,p_spin INT,p_team UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid(); d drafts%ROWTYPE; made INT; price NUMERIC;
BEGIN
  SELECT * INTO d FROM drafts WHERE id=p_id FOR UPDATE;
  IF NOT FOUND OR NOT ((uid IS NOT NULL AND d.user_id=uid) OR (p_token IS NOT NULL AND d.token=p_token)) THEN
    RAISE EXCEPTION 'Draft not found.' USING ERRCODE='P0001';
  END IF;
  made:=cardinality(d.picks);
  IF p_spin BETWEEN 1 AND made AND d.picks[p_spin]=p_team THEN RETURN draft_state(d); END IF;
  IF d.submitted_at IS NOT NULL OR p_spin<=made THEN
    RAISE EXCEPTION 'That spin is already picked.' USING ERRCODE='P0001';
  END IF;
  IF p_spin IS DISTINCT FROM made+1 THEN RAISE EXCEPTION 'Pick the spins in order.' USING ERRCODE='P0001'; END IF;
  IF NOT (d.spins->(p_spin-1)->'teams') @> to_jsonb(p_team::text) THEN
    RAISE EXCEPTION 'That team isn’t in this spin.' USING ERRCODE='P0001';
  END IF;
  -- Late at night is fine; tomorrow is a new draft.
  IF d.day<>draft_today() AND NOW()>d.created_at+INTERVAL '1 hour' THEN
    RAISE EXCEPTION 'This draft closed at midnight. Today’s is ready.' USING ERRCODE='P0001';
  END IF;
  SELECT current_price INTO price FROM team_prices WHERE team_id=p_team;
  IF COALESCE(price,0)<=0 THEN RAISE EXCEPTION 'That team is out. Pick another.' USING ERRCODE='P0001'; END IF;
  UPDATE drafts SET picks=picks||p_team,pick_prices=pick_prices||price,pick_times=pick_times||NOW(),
    submitted_at=CASE WHEN p_spin=5 THEN NOW() END
  WHERE id=p_id RETURNING * INTO d;
  RETURN draft_state(d);
END;
$$;

-- A finished draft's result, public by id (shared links). Live returns until
-- the 24 hours are up, then final. Unfinished drafts show nothing.
CREATE OR REPLACE FUNCTION public.get_draft(p_id UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d drafts%ROWTYPE; mine NUMERIC; settled BOOLEAN; better INT; others INT; picks JSONB;
BEGIN
  SELECT * INTO d FROM drafts WHERE id=p_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF d.submitted_at IS NULL THEN RETURN jsonb_build_object('id',d.id,'day',d.day,'status','open'); END IF;
  IF d.settled_at IS NULL AND d.submitted_at+INTERVAL '24 hours'<=NOW() THEN
    PERFORM draft_settle(d.day);
    SELECT * INTO d FROM drafts WHERE id=p_id;
  END IF;
  settled:=d.settled_at IS NOT NULL;
  mine:=COALESCE(d.final_return,draft_live_return(d.picks,d.pick_prices),0);
  -- Settled drafts rank among the day's settled drafts; live ones among the
  -- day's finished drafts so far.
  SELECT count(*) FILTER (WHERE s.score<mine),count(*) INTO better,others
  FROM (SELECT COALESCE(o.final_return,draft_live_return(o.picks,o.pick_prices),0) AS score
    FROM drafts o WHERE o.day=d.day AND o.id<>d.id AND o.submitted_at IS NOT NULL
      AND (NOT settled OR o.settled_at IS NOT NULL)) s;
  SELECT jsonb_agg(draft_team_json(x.team,(SELECT b.n::int FROM jsonb_array_elements(d.spins->(x.n::int-1)->'teams')
        WITH ORDINALITY AS b(id,n) WHERE b.id #>> '{}'=x.team::text))
      ||jsonb_build_object('pickPrice',x.pp,'pickedAt',x.at,
        'endPrice',CASE WHEN settled THEN draft_price_at(x.team,x.at+INTERVAL '24 hours') END)
      ORDER BY x.n)
  INTO picks FROM unnest(d.picks,d.pick_prices,d.pick_times) WITH ORDINALITY AS x(team,pp,at,n);
  RETURN jsonb_build_object('id',d.id,'day',d.day,'status',CASE WHEN settled THEN 'final' ELSE 'live' END,
    'submittedAt',d.submitted_at,'settlesAt',d.submitted_at+INTERVAL '24 hours',
    'returnPct',round(mine*100,2),
    'percentile',CASE WHEN others>0 THEN round(100.0*better/others)::int END,
    'players',others+1,'picks',picks);
END;
$$;

-- After sign-up: the install's guest drafts move to the account, except on
-- days the account already has its own.
CREATE OR REPLACE FUNCTION public.claim_drafts(p_token UUID)
RETURNS INT
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid(); n INT;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE='P0001'; END IF;
  IF p_token IS NULL OR NOT EXISTS(SELECT 1 FROM users WHERE id=uid) THEN RETURN 0; END IF;
  UPDATE drafts d SET user_id=uid WHERE d.token=p_token AND d.user_id IS NULL
    AND NOT EXISTS(SELECT 1 FROM drafts o WHERE o.user_id=uid AND o.day=d.day);
  GET DIAGNOSTICS n=ROW_COUNT;
  RETURN n;
END;
$$;

REVOKE ALL ON FUNCTION public.draft_today() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.draft_price_at(UUID,TIMESTAMPTZ) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.draft_live_return(UUID[],NUMERIC[]) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.draft_settle(DATE) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.draft_draw_spins() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.draft_team_json(UUID,INT) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.draft_state(public.drafts) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.start_draft(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pick_draft(UUID,UUID,INT,UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_draft(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.claim_drafts(UUID) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.start_draft(UUID) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pick_draft(UUID,UUID,INT,UUID) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_draft(UUID) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_drafts(UUID) TO authenticated;

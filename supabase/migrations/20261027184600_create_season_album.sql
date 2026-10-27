-- Season album (plan "2. Season album").
--
-- Every team belongs to one division of its sport. A set (a division, or a
-- whole sport) is complete while you hold every team in it at once
-- (quantity > 0). Teams below the buy floor (0.50: they can't be bought or
-- gifted) don't count either way. Once any team in a set is out of the
-- championship race (lock_reason 'Out of the championship race.') the set is
-- closed for the season, so late-season sets don't become trivial.
--
-- Rewards use kind 'album' (allowed by 20261027183957), once per set per
-- season, through the unique game_rewards key:
--   division set  one gift of 3 shares    album:<sport>:<season>:<division>
--   whole sport   one gift of 25 shares   album:<sport>:<season>
--                 plus that season's badge, game_badges 'album-<sport>-<season>'
-- The album season is the sport's last COMPLETED season payout year + 1
-- (2026 while a sport has none), so a season payout starts a fresh album.

CREATE TABLE public.team_divisions (
  team_id UUID PRIMARY KEY REFERENCES public.teams(id) ON DELETE CASCADE,
  sport public.sport NOT NULL,
  -- Display name, e.g. 'AFC East', 'Atlantic', 'NL West'.
  division TEXT NOT NULL CHECK (length(division) BETWEEN 1 AND 40),
  -- Order of the division within its sport (1 first).
  position SMALLINT NOT NULL CHECK (position BETWEEN 1 AND 20),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX team_divisions_sport_position ON public.team_divisions(sport,position);
ALTER TABLE public.team_divisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY team_divisions_read ON public.team_divisions FOR SELECT TO anon,authenticated USING (true);
REVOKE ALL ON public.team_divisions FROM anon,authenticated;
GRANT SELECT ON public.team_divisions TO anon,authenticated;

-- Divisions from the seed comments (002 football and hockey, 019 baseball);
-- basketball's seed (008) has none, so its six divisions are listed here.
-- Hockey's Central holds Utah (the old Arizona slot).
INSERT INTO public.team_divisions(team_id,sport,division,position)
SELECT t.id,t.sport,d.division,d.position
FROM (VALUES
  ('NFL','AFC East',1,'BUF,MIA,NE,NYJ'),
  ('NFL','AFC North',2,'BAL,CIN,CLE,PIT'),
  ('NFL','AFC South',3,'HOU,IND,JAX,TEN'),
  ('NFL','AFC West',4,'DEN,KC,LV,LAC'),
  ('NFL','NFC East',5,'DAL,NYG,PHI,WAS'),
  ('NFL','NFC North',6,'CHI,DET,GB,MIN'),
  ('NFL','NFC South',7,'ATL,CAR,NO,TB'),
  ('NFL','NFC West',8,'ARI,LAR,SF,SEA'),
  ('NHL','Atlantic',1,'BOS,BUF,DET,FLA,MTL,OTT,TBL,TOR'),
  ('NHL','Metropolitan',2,'CAR,CBJ,NJD,NYI,NYR,PHI,PIT,WSH'),
  ('NHL','Central',3,'UTA,CHI,COL,DAL,MIN,NSH,STL,WPG'),
  ('NHL','Pacific',4,'ANA,CGY,EDM,LAK,SJS,SEA,VAN,VGK'),
  ('NBA','Atlantic',1,'BOS,BKN,NYK,PHI,TOR'),
  ('NBA','Central',2,'CHI,CLE,DET,IND,MIL'),
  ('NBA','Southeast',3,'ATL,CHA,MIA,ORL,WAS'),
  ('NBA','Northwest',4,'DEN,MIN,OKC,POR,UTA'),
  ('NBA','Pacific',5,'GSW,LAC,LAL,PHX,SAC'),
  ('NBA','Southwest',6,'DAL,HOU,MEM,NOP,SAS'),
  ('MLB','AL East',1,'BAL,BOS,NYY,TB,TOR'),
  ('MLB','AL Central',2,'CWS,CLE,DET,KC,MIN'),
  ('MLB','AL West',3,'HOU,LAA,ATH,SEA,TEX'),
  ('MLB','NL East',4,'ATL,MIA,NYM,PHI,WSH'),
  ('MLB','NL Central',5,'CHC,CIN,MIL,PIT,STL'),
  ('MLB','NL West',6,'ARI,COL,LAD,SD,SF')
) d(sport,division,position,tickers)
CROSS JOIN LATERAL unnest(string_to_array(d.tickers,',')) x(ticker)
JOIN public.teams t ON t.sport::text=d.sport AND t.team_abbreviation=x.ticker;

-- Every team gets exactly one division (team_id is the key), or nothing applies.
DO $$
DECLARE teams_n INTEGER; seeded INTEGER; missing TEXT;
BEGIN
  SELECT count(*) INTO teams_n FROM public.teams;
  SELECT count(*) INTO seeded FROM public.team_divisions;
  SELECT string_agg(t.sport::text||' '||t.team_abbreviation,', ') INTO missing
  FROM public.teams t WHERE NOT EXISTS(SELECT 1 FROM public.team_divisions d WHERE d.team_id=t.id);
  IF seeded<>124 OR teams_n<>124 OR missing IS NOT NULL THEN
    RAISE EXCEPTION 'team_divisions seed: % of % teams, missing %',seeded,teams_n,missing;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.album_season(p_sport public.sport)
RETURNS INTEGER
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT COALESCE(max(p.season_year)+1,2026) FROM season_payouts p
  WHERE p.sport=p_sport AND p.status='COMPLETED';
$$;

CREATE OR REPLACE FUNCTION public.album_sport_name(p_sport public.sport)
RETURNS TEXT
LANGUAGE sql IMMUTABLE SET search_path=public AS $$
  SELECT CASE p_sport::text WHEN 'NFL' THEN 'Football' WHEN 'NBA' THEN 'Basketball'
    WHEN 'NHL' THEN 'Hockey' WHEN 'MLB' THEN 'Baseball' ELSE 'Sport' END;
$$;

-- One row per team of each active sport, with the player's album state.
CREATE OR REPLACE FUNCTION public.album_teams(p_user UUID)
RETURNS TABLE(sport public.sport,season INTEGER,division TEXT,division_position SMALLINT,team_id UUID,
  ticker TEXT,team_name TEXT,color TEXT,secondary TEXT,held BOOLEAN,buyable BOOLEAN,eliminated BOOLEAN)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT d.sport,album_season(d.sport),d.division,d.position,t.id,t.team_abbreviation,t.team_name,
    t.color,t.secondary_color,
    COALESCE(h.quantity,0)>0,
    NOT x.out AND tp.current_price>=0.5,
    x.out
  FROM team_divisions d
  JOIN teams t ON t.id=d.team_id
  JOIN team_prices tp ON tp.team_id=t.id
  LEFT JOIN holdings h ON h.user_id=p_user AND h.team_id=t.id
  CROSS JOIN LATERAL (SELECT COALESCE(t.is_locked AND t.lock_reason='Out of the championship race.',false) AS out) x
  WHERE NOT EXISTS(SELECT 1 FROM sport_settings ss WHERE ss.sport=d.sport AND NOT ss.is_active);
$$;

-- Division sets plus one whole-sport set per sport (division NULL).
CREATE OR REPLACE FUNCTION public.album_sets(p_user UUID)
RETURNS TABLE(sport public.sport,season INTEGER,division TEXT,division_position SMALLINT,total INTEGER,
  have INTEGER,closed BOOLEAN,complete BOOLEAN,reward_key TEXT,reward_name TEXT,shares INTEGER)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  WITH s AS (
    SELECT a.sport,a.season,a.division,a.division_position,
      (count(*) FILTER (WHERE a.buyable))::int AS total,
      (count(*) FILTER (WHERE a.buyable AND a.held))::int AS have,
      bool_or(a.eliminated) AS closed
    FROM album_teams(p_user) a
    GROUP BY GROUPING SETS ((a.sport,a.season,a.division,a.division_position),(a.sport,a.season))
  )
  SELECT s.sport,s.season,s.division,s.division_position,s.total,s.have,s.closed,
    s.total>0 AND s.have=s.total AND NOT s.closed,
    'album:'||s.sport::text||':'||s.season||COALESCE(':'||s.division,''),
    COALESCE(s.division||' set',album_sport_name(s.sport)||' album'),
    CASE WHEN s.division IS NULL THEN 25 ELSE 3 END
  FROM s;
$$;

-- Grants every complete, unrewarded set. Returns the new gifts' reward ids.
CREATE OR REPLACE FUNCTION public.album_claim(p_user UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s RECORD; rid UUID; ids JSONB:='[]'::jsonb; badge TEXT; label TEXT;
BEGIN
  -- Holdings are read after the lock, so a trade can't land mid-claim.
  PERFORM 1 FROM users WHERE id=p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found.'; END IF;
  FOR s IN
    SELECT a.* FROM album_sets(p_user) a
    WHERE a.complete AND NOT EXISTS(SELECT 1 FROM game_rewards r WHERE r.user_id=p_user AND r.key=a.reward_key)
    ORDER BY a.division IS NULL,a.sport,a.division_position
  LOOP
    IF NOT grant_share_opening(p_user,s.reward_key,'album',s.reward_name,s.shares) THEN CONTINUE; END IF;
    -- gift_insert leaves this kind waiting on a chip; album gifts go straight to the gift box.
    UPDATE game_rewards SET claimed_at=COALESCE(claimed_at,NOW())
    WHERE user_id=p_user AND key=s.reward_key RETURNING id INTO rid;
    ids:=ids||to_jsonb(rid);
    IF s.division IS NULL THEN
      badge:='album-'||s.sport::text||'-'||s.season;
      label:=album_sport_name(s.sport)||' album '||s.season;
      INSERT INTO game_badges(key,name,detail,reward,position,openings)
      VALUES(badge,label,'Hold every '||lower(album_sport_name(s.sport))||' team at once.',0,
        100+(s.season-2026)*10+COALESCE(array_position(ARRAY['NFL','NBA','NHL','MLB'],s.sport::text),5),25)
      ON CONFLICT(key) DO NOTHING;
      INSERT INTO game_earned_badges(user_id,badge_key) VALUES(p_user,badge) ON CONFLICT DO NOTHING;
      -- The 25-share gift is this badge's reward. The zero-coin badge row
      -- celebrates it and stops the sync from paying the badge again.
      PERFORM award_game_reward(p_user,'badge:'||badge,'badge',label,0,
        'You held every '||lower(album_sport_name(s.sport))||' team at once.');
    END IF;
  END LOOP;
  RETURN ids;
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_album()
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in to fill your album.'; END IF;
  RETURN album_claim(uid);
END;
$$;

-- Claims first, then returns the album: per sport its whole-sport set and
-- divisions, each with its teams. `granted` lists gifts this call added.
CREATE OR REPLACE FUNCTION public.get_album()
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid UUID:=auth.uid(); granted JSONB;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in to see your album.'; END IF;
  granted:=album_claim(uid);
  RETURN (
    WITH sets AS MATERIALIZED (
      SELECT a.*,EXISTS(SELECT 1 FROM game_rewards r WHERE r.user_id=uid AND r.key=a.reward_key) AS rewarded
      FROM album_sets(uid) a
    ), tm AS MATERIALIZED (SELECT * FROM album_teams(uid))
    SELECT jsonb_build_object('granted',granted,'sports',COALESCE(jsonb_agg(jsonb_build_object(
      'sport',s.sport,'season',s.season,'total',s.total,'held',s.have,'closed',s.closed,
      'complete',s.complete,'rewarded',s.rewarded,'shares',s.shares,
      'divisions',COALESCE((SELECT jsonb_agg(jsonb_build_object(
          'division',d.division,'total',d.total,'held',d.have,'closed',d.closed,
          'complete',d.complete,'rewarded',d.rewarded,'shares',d.shares,
          'teams',(SELECT jsonb_agg(jsonb_build_object('id',t.team_id,'ticker',t.ticker,'name',t.team_name,
              'color',t.color,'secondary',t.secondary,'held',t.held,'buyable',t.buyable,'eliminated',t.eliminated)
            ORDER BY t.team_name) FROM tm t WHERE t.sport=d.sport AND t.division=d.division))
        ORDER BY d.division_position) FROM sets d WHERE d.sport=s.sport AND d.division IS NOT NULL),'[]'::jsonb))
      ORDER BY array_position(ARRAY['NFL','NBA','NHL','MLB'],s.sport::text)),'[]'::jsonb))
    FROM sets s WHERE s.division IS NULL
  );
END;
$$;

REVOKE ALL ON FUNCTION public.album_season(public.sport) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.album_sport_name(public.sport) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.album_teams(UUID) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.album_sets(UUID) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.album_claim(UUID) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.claim_album() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_album() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.claim_album() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_album() TO authenticated;

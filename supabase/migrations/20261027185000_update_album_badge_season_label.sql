-- Album season badges are named the way players say the season: football,
-- basketball and hockey seasons span two years ("Football album 2026-27"),
-- baseball's is one ("Baseball album 2026"). Album season S of a spanning
-- sport is the one whose title is decided in S (payout season_year S).

CREATE OR REPLACE FUNCTION public.album_season_label(p_sport public.sport,p_season INTEGER)
RETURNS TEXT
LANGUAGE sql IMMUTABLE SET search_path=public AS $$
  SELECT CASE WHEN p_sport::text='MLB' THEN p_season::text
    ELSE (p_season-1)::text||'-'||lpad((p_season%100)::text,2,'0') END;
$$;
REVOKE ALL ON FUNCTION public.album_season_label(public.sport,INTEGER) FROM PUBLIC,anon,authenticated;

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
      label:=album_sport_name(s.sport)||' album '||album_season_label(s.sport,s.season);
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
REVOKE ALL ON FUNCTION public.album_claim(UUID) FROM PUBLIC,anon,authenticated;

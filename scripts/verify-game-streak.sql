-- Read-only check of the streak rules (freezes, repair, day-7 bonus) in
-- game_streak_step, plus the bad-luck meter and tier floors. Returns one row
-- per failing case; no rows means every rule holds.
--   supabase db query --linked -f scripts/verify-game-streak.sql
WITH cases(name,l,t,st,fr,rs,rd,want_streak,want_freezes,want_repair,want_used,want_restored) AS (VALUES
  ('first visit',NULL::date,'2026-10-27'::date,0,0,NULL::int,NULL::date,1,0,NULL::int,0,false),
  ('same day is a no-op','2026-10-27','2026-10-27',5,1,NULL,NULL,5,1,NULL,0,false),
  ('day 7 earns a freeze','2026-10-26','2026-10-27',6,0,NULL,NULL,7,1,NULL,0,false),
  ('day 14 earns a second','2026-10-26','2026-10-27',13,1,NULL,NULL,14,2,NULL,0,false),
  ('hold at most two','2026-10-26','2026-10-27',20,2,NULL,NULL,21,2,NULL,0,false),
  ('a freeze covers a missed day','2026-10-25','2026-10-27',8,1,NULL,NULL,9,0,NULL,1,false),
  ('two freezes cover two days','2026-10-24','2026-10-27',9,2,NULL,NULL,10,0,NULL,2,false),
  ('7+ break starts a repair','2026-10-25','2026-10-27',9,0,NULL,NULL,1,0,9,0,false),
  ('freeze then break starts a repair','2026-10-24','2026-10-27',9,1,NULL,NULL,1,0,9,1,false),
  ('short streak breaks for good','2026-10-25','2026-10-27',5,0,NULL,NULL,1,0,NULL,0,false),
  ('long gap: no repair','2026-10-23','2026-10-27',12,0,NULL,NULL,1,0,NULL,0,false),
  ('second day restores +2','2026-10-26','2026-10-27',1,0,12,'2026-10-26'::date,14,1,NULL,0,true),
  ('missing the second day ends it','2026-10-25','2026-10-27',1,0,12,'2026-10-25'::date,1,0,NULL,0,false)
)
SELECT 'streak: '||c.name AS failure FROM cases c, LATERAL game_streak_step(c.l,c.t,c.st,c.fr,c.rs,c.rd) s
WHERE s.streak<>c.want_streak OR s.freezes<>c.want_freezes OR s.repair_streak IS DISTINCT FROM c.want_repair
  OR s.freezes_used<>c.want_used OR s.restored<>c.want_restored
UNION ALL
SELECT 'tier floor '||p FROM (VALUES (0::numeric,'common'),(1.99,'common'),(2,'rare'),(4.99,'rare'),(5,'epic'),
  (9.99,'epic'),(10,'elite'),(19.99,'elite'),(20,'legendary')) x(p,want) WHERE gift_tier(p)<>want
UNION ALL
SELECT 'next tier '||coalesce(t,'null') FROM (VALUES ('common','rare'),('rare','epic'),('epic','elite'),
  ('elite','legendary'),('legendary',NULL)) x(t,want) WHERE gift_next_tier(t) IS DISTINCT FROM want
UNION ALL
-- The meter never promises more than 5 gifts and never less than 1.
SELECT 'luck out of range for '||user_id FROM (SELECT DISTINCT user_id FROM game_rewards WHERE share IS NOT NULL) u
WHERE gift_luck(user_id) NOT BETWEEN 1 AND 5;

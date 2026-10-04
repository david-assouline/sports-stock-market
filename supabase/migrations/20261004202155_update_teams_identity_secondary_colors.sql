-- Second colors are the ones fans actually see on jerseys and logos, not
-- small accents. Teams whose identity is one color plus white get white (the
-- crest turns it into a light tint of the main color). Owner review,
-- 2026-10-04: e.g. Dodgers and Yankees don't wear red.

UPDATE public.teams t
SET color = COALESCE(v.color, t.color), secondary_color = v.secondary_color
FROM (VALUES
  ('MLB', 'LAD', NULL,      '#FFFFFF'),
  ('MLB', 'NYY', '#0C2340', '#FFFFFF'),
  ('MLB', 'KC',  NULL,      '#FFFFFF'),
  ('MLB', 'TOR', NULL,      '#1D2D5C'),
  ('MLB', 'ARI', NULL,      '#000000'),
  ('NBA', 'BOS', NULL,      '#FFFFFF'),
  ('NBA', 'MIA', NULL,      '#000000'),
  ('NFL', 'ARI', NULL,      '#000000'),
  ('NFL', 'BAL', NULL,      '#000000'),
  ('NFL', 'CAR', NULL,      '#101820'),
  ('NFL', 'IND', NULL,      '#FFFFFF'),
  ('NFL', 'JAX', NULL,      '#101820'),
  ('NFL', 'NYJ', NULL,      '#FFFFFF'),
  ('NFL', 'TEN', NULL,      '#0C2340'),
  ('NHL', 'ANA', NULL,      '#000000'),
  ('NHL', 'DAL', NULL,      '#111111'),
  ('NHL', 'SJS', NULL,      '#000000'),
  ('NHL', 'WPG', NULL,      '#004C97')
) AS v(sport, abbr, color, secondary_color)
WHERE t.sport::text = v.sport AND t.team_abbreviation = v.abbr;

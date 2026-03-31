-- ============================================================================
-- ADD MLB TEAMS
-- ============================================================================

INSERT INTO teams (full_name, city, team_name, team_abbreviation, sport, color) VALUES
-- AL East
('Baltimore Orioles', 'Baltimore', 'Orioles', 'BAL', 'MLB', '#DF4601'),
('Boston Red Sox', 'Boston', 'Red Sox', 'BOS', 'MLB', '#BD3039'),
('New York Yankees', 'New York', 'Yankees', 'NYY', 'MLB', '#003087'),
('Tampa Bay Rays', 'St. Petersburg', 'Rays', 'TB', 'MLB', '#092C5C'),
('Toronto Blue Jays', 'Toronto', 'Blue Jays', 'TOR', 'MLB', '#134A8E'),
-- AL Central
('Chicago White Sox', 'Chicago', 'White Sox', 'CWS', 'MLB', '#27251F'),
('Cleveland Guardians', 'Cleveland', 'Guardians', 'CLE', 'MLB', '#00385D'),
('Detroit Tigers', 'Detroit', 'Tigers', 'DET', 'MLB', '#0C2340'),
('Kansas City Royals', 'Kansas City', 'Royals', 'KC', 'MLB', '#004687'),
('Minnesota Twins', 'Minneapolis', 'Twins', 'MIN', 'MLB', '#002B5C'),
-- AL West
('Houston Astros', 'Houston', 'Astros', 'HOU', 'MLB', '#002D62'),
('Los Angeles Angels', 'Anaheim', 'Angels', 'LAA', 'MLB', '#BA0021'),
('Athletics', 'Sacramento', 'Athletics', 'ATH', 'MLB', '#003831'),
('Seattle Mariners', 'Seattle', 'Mariners', 'SEA', 'MLB', '#0C2C56'),
('Texas Rangers', 'Arlington', 'Rangers', 'TEX', 'MLB', '#003278'),
-- NL East
('Atlanta Braves', 'Atlanta', 'Braves', 'ATL', 'MLB', '#CE1141'),
('Miami Marlins', 'Miami', 'Marlins', 'MIA', 'MLB', '#00A3E0'),
('New York Mets', 'New York', 'Mets', 'NYM', 'MLB', '#002D72'),
('Philadelphia Phillies', 'Philadelphia', 'Phillies', 'PHI', 'MLB', '#E81828'),
('Washington Nationals', 'Washington', 'Nationals', 'WSH', 'MLB', '#AB0003'),
-- NL Central
('Chicago Cubs', 'Chicago', 'Cubs', 'CHC', 'MLB', '#0E3386'),
('Cincinnati Reds', 'Cincinnati', 'Reds', 'CIN', 'MLB', '#C6011F'),
('Milwaukee Brewers', 'Milwaukee', 'Brewers', 'MIL', 'MLB', '#12284B'),
('Pittsburgh Pirates', 'Pittsburgh', 'Pirates', 'PIT', 'MLB', '#27251F'),
('St. Louis Cardinals', 'St. Louis', 'Cardinals', 'STL', 'MLB', '#C41E3A'),
-- NL West
('Arizona Diamondbacks', 'Phoenix', 'Diamondbacks', 'ARI', 'MLB', '#A71930'),
('Colorado Rockies', 'Denver', 'Rockies', 'COL', 'MLB', '#33006F'),
('Los Angeles Dodgers', 'Los Angeles', 'Dodgers', 'LAD', 'MLB', '#005A9C'),
('San Diego Padres', 'San Diego', 'Padres', 'SD', 'MLB', '#2F241D'),
('San Francisco Giants', 'San Francisco', 'Giants', 'SF', 'MLB', '#FD5A1E');

-- Initialize team prices (default ~1/30 probability, $10 price)
INSERT INTO team_prices (team_id, championship_win_probability, current_price)
SELECT
  id,
  0.0333,
  10.00
FROM teams
WHERE sport = 'MLB';

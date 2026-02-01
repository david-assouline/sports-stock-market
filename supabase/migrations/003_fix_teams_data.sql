-- ============================================================================
-- FIX TEAMS DATA: Use actual data from MongoDB production
-- ============================================================================

-- Clear existing data (inserted with improvised ESPN IDs)
DELETE FROM team_prices;
DELETE FROM teams;

-- ============================================================================
-- NFL TEAMS (from MongoDB production)
-- ============================================================================

INSERT INTO teams (full_name, city, team_name, team_abbreviation, espn_id, sport, color) VALUES
('Buffalo Bills', 'Buffalo', 'Bills', 'BUF', 2, 'NFL', '#003087'),
('Philadelphia Eagles', 'Philadelphia', 'Eagles', 'PHI', 21, 'NFL', '#004C54'),
('Detroit Lions', 'Detroit', 'Lions', 'DET', 8, 'NFL', '#0076B6'),
('Green Bay Packers', 'Green Bay', 'Packers', 'GB', 9, 'NFL', '#203731'),
('Kansas City Chiefs', 'Kansas City', 'Chiefs', 'KC', 12, 'NFL', '#E31837'),
('Baltimore Ravens', 'Baltimore', 'Ravens', 'BAL', 33, 'NFL', '#241773'),
('Los Angeles Chargers', 'Los Angeles', 'Chargers', 'LAC', 24, 'NFL', '#002A5E'),
('Los Angeles Rams', 'Los Angeles', 'Rams', 'LAR', 14, 'NFL', '#003594'),
('Indianapolis Colts', 'Indianapolis', 'Colts', 'IND', 11, 'NFL', '#002C5F'),
('San Francisco 49ers', 'San Francisco', '49ers', 'SF', 25, 'NFL', '#AA0000'),
('Denver Broncos', 'Denver', 'Broncos', 'DEN', 7, 'NFL', '#FB4F14'),
('Washington Commanders', 'Washington', 'Commanders', 'WAS', 28, 'NFL', '#5B2B2F'),
('Jacksonville Jaguars', 'Jacksonville', 'Jaguars', 'JAX', 30, 'NFL', '#006778'),
('Tampa Bay Buccaneers', 'Tampa Bay', 'Buccaneers', 'TB', 27, 'NFL', '#D50A0A'),
('Houston Texans', 'Houston', 'Texans', 'HOU', 34, 'NFL', '#03202F'),
('Seattle Seahawks', 'Seattle', 'Seahawks', 'SEA', 26, 'NFL', '#002244'),
('New England Patriots', 'New England', 'Patriots', 'NE', 17, 'NFL', '#002244'),
('Pittsburgh Steelers', 'Pittsburgh', 'Steelers', 'PIT', 23, 'NFL', '#101820'),
('Minnesota Vikings', 'Minnesota', 'Vikings', 'MIN', 16, 'NFL', '#4F2683'),
('Dallas Cowboys', 'Dallas', 'Cowboys', 'DAL', 6, 'NFL', '#003594'),
('Chicago Bears', 'Chicago', 'Bears', 'CHI', 3, 'NFL', '#0B162A'),
('Atlanta Falcons', 'Atlanta', 'Falcons', 'ATL', 1, 'NFL', '#A71930'),
('Arizona Cardinals', 'Arizona', 'Cardinals', 'ARI', 22, 'NFL', '#97233F'),
('Cleveland Browns', 'Cleveland', 'Browns', 'CLE', 5, 'NFL', '#311D00'),
('Miami Dolphins', 'Miami', 'Dolphins', 'MIA', 15, 'NFL', '#008E97'),
('Las Vegas Raiders', 'Las Vegas', 'Raiders', 'LV', 13, 'NFL', '#000000'),
('Tennessee Titans', 'Tennessee', 'Titans', 'TEN', 10, 'NFL', '#0C233F'),
('New York Giants', 'New York', 'Giants', 'NYG', 19, 'NFL', '#0B2265'),
('Carolina Panthers', 'Carolina', 'Panthers', 'CAR', 29, 'NFL', '#0085CA'),
('Cincinnati Bengals', 'Cincinnati', 'Bengals', 'CIN', 4, 'NFL', '#FB4F14'),
('New Orleans Saints', 'New Orleans', 'Saints', 'NO', 18, 'NFL', '#D3BC8D'),
('New York Jets', 'New York', 'Jets', 'NYJ', 20, 'NFL', '#125740');

-- ============================================================================
-- NHL TEAMS (from MongoDB production)
-- ============================================================================

INSERT INTO teams (full_name, city, team_name, team_abbreviation, espn_id, sport, color) VALUES
('Calgary Flames', 'Calgary', 'Flames', 'CGY', 3, 'NHL', '#C8102E'),
('Montreal Canadiens', 'Montreal', 'Canadiens', 'MTL', 10, 'NHL', '#CE1126'),
('Utah Mammoth', 'Utah', 'Mammoth', 'UTA', 129764, 'NHL', '#000000'),
('Vancouver Canucks', 'Vancouver', 'Canucks', 'VAN', 22, 'NHL', '#00315B'),
('New York Islanders', 'Elmont', 'Islanders', 'NYI', 12, 'NHL', '#002868'),
('Toronto Maple Leafs', 'Toronto', 'Maple Leafs', 'TOR', 21, 'NHL', '#0038A8'),
('Washington Capitals', 'Washington', 'Capitals', 'WSH', 23, 'NHL', '#C8102E'),
('Vegas Golden Knights', 'Las Vegas', 'Golden Knights', 'VGK', 37, 'NHL', '#B4975A'),
('Columbus Blue Jackets', 'Columbus', 'Blue Jackets', 'CBJ', 29, 'NHL', '#041E42'),
('Philadelphia Flyers', 'Philadelphia', 'Flyers', 'PHI', 15, 'NHL', '#F1B42F'),
('Seattle Kraken', 'Seattle', 'Kraken', 'SEA', 124292, 'NHL', '#0092A8'),
('Tampa Bay Lightning', 'Tampa Bay', 'Lightning', 'TBL', 20, 'NHL', '#0038A8'),
('Carolina Hurricanes', 'Raleigh', 'Hurricanes', 'CAR', 7, 'NHL', '#C8102E'),
('Nashville Predators', 'Nashville', 'Predators', 'NSH', 27, 'NHL', '#FFB81C'),
('Florida Panthers', 'Sunrise', 'Panthers', 'FLA', 26, 'NHL', '#C8102E'),
('Buffalo Sabres', 'Buffalo', 'Sabres', 'BUF', 2, 'NHL', '#0038A8'),
('Edmonton Oilers', 'Edmonton', 'Oilers', 'EDM', 6, 'NHL', '#00205B'),
('Ottawa Senators', 'Ottawa', 'Senators', 'OTT', 14, 'NHL', '#C8102E'),
('San Jose Sharks', 'San Jose', 'Sharks', 'SJS', 18, 'NHL', '#006271'),
('Winnipeg Jets', 'Winnipeg', 'Jets', 'WPG', 28, 'NHL', '#004C97'),
('Chicago Blackhawks', 'Chicago', 'Blackhawks', 'CHI', 4, 'NHL', '#CE1126'),
('Dallas Stars', 'Dallas', 'Stars', 'DAL', 9, 'NHL', '#00843D'),
('Minnesota Wild', 'Saint Paul', 'Wild', 'MIN', 30, 'NHL', '#154734'),
('Los Angeles Kings', 'Los Angeles', 'Kings', 'LAK', 8, 'NHL', '#000000'),
('New Jersey Devils', 'Newark', 'Devils', 'NJD', 11, 'NHL', '#CE1126'),
('St. Louis Blues', 'St. Louis', 'Blues', 'STL', 19, 'NHL', '#0038A8'),
('Anaheim Ducks', 'Anaheim', 'Ducks', 'ANA', 25, 'NHL', '#00004E'),
('Detroit Red Wings', 'Detroit', 'Red Wings', 'DET', 5, 'NHL', '#C8102E'),
('Colorado Avalanche', 'Denver', 'Avalanche', 'COL', 17, 'NHL', '#6F263D'),
('Pittsburgh Penguins', 'Pittsburgh', 'Penguins', 'PIT', 16, 'NHL', '#000000'),
('Boston Bruins', 'Boston', 'Bruins', 'BOS', 1, 'NHL', '#FFC72C'),
('New York Rangers', 'New York', 'Rangers', 'NYR', 13, 'NHL', '#CE1126');

-- ============================================================================
-- INITIALIZE TEAM PRICES
-- ============================================================================

INSERT INTO team_prices (team_id, championship_win_probability, current_price, expected_wins)
SELECT
  id,
  0.03125,
  10.00,
  8.5
FROM teams
WHERE sport = 'NFL';

INSERT INTO team_prices (team_id, championship_win_probability, current_price, expected_wins)
SELECT
  id,
  0.03125,
  10.00,
  41.0
FROM teams
WHERE sport = 'NHL';

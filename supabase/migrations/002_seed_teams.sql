-- ============================================================================
-- SEED DATA: NFL TEAMS
-- ============================================================================

INSERT INTO teams (full_name, city, team_name, team_abbreviation, espn_id, sport, color) VALUES
-- AFC East
('Buffalo Bills', 'Buffalo', 'Bills', 'BUF', 2, 'NFL', '#00338D'),
('Miami Dolphins', 'Miami', 'Dolphins', 'MIA', 15, 'NFL', '#008E97'),
('New England Patriots', 'New England', 'Patriots', 'NE', 17, 'NFL', '#002244'),
('New York Jets', 'New York', 'Jets', 'NYJ', 20, 'NFL', '#125740'),

-- AFC North
('Baltimore Ravens', 'Baltimore', 'Ravens', 'BAL', 33, 'NFL', '#241773'),
('Cincinnati Bengals', 'Cincinnati', 'Bengals', 'CIN', 4, 'NFL', '#FB4F14'),
('Cleveland Browns', 'Cleveland', 'Browns', 'CLE', 5, 'NFL', '#311D00'),
('Pittsburgh Steelers', 'Pittsburgh', 'Steelers', 'PIT', 23, 'NFL', '#FFB612'),

-- AFC South
('Houston Texans', 'Houston', 'Texans', 'HOU', 34, 'NFL', '#03202F'),
('Indianapolis Colts', 'Indianapolis', 'Colts', 'IND', 11, 'NFL', '#002C5F'),
('Jacksonville Jaguars', 'Jacksonville', 'Jaguars', 'JAX', 30, 'NFL', '#006778'),
('Tennessee Titans', 'Tennessee', 'Titans', 'TEN', 10, 'NFL', '#0C2340'),

-- AFC West
('Denver Broncos', 'Denver', 'Broncos', 'DEN', 7, 'NFL', '#FB4F14'),
('Kansas City Chiefs', 'Kansas City', 'Chiefs', 'KC', 12, 'NFL', '#E31837'),
('Las Vegas Raiders', 'Las Vegas', 'Raiders', 'LV', 13, 'NFL', '#000000'),
('Los Angeles Chargers', 'Los Angeles', 'Chargers', 'LAC', 24, 'NFL', '#0080C6'),

-- NFC East
('Dallas Cowboys', 'Dallas', 'Cowboys', 'DAL', 6, 'NFL', '#003594'),
('New York Giants', 'New York', 'Giants', 'NYG', 19, 'NFL', '#0B2265'),
('Philadelphia Eagles', 'Philadelphia', 'Eagles', 'PHI', 21, 'NFL', '#004C54'),
('Washington Commanders', 'Washington', 'Commanders', 'WAS', 28, 'NFL', '#5A1414'),

-- NFC North
('Chicago Bears', 'Chicago', 'Bears', 'CHI', 3, 'NFL', '#0B162A'),
('Detroit Lions', 'Detroit', 'Lions', 'DET', 8, 'NFL', '#0076B6'),
('Green Bay Packers', 'Green Bay', 'Packers', 'GB', 9, 'NFL', '#203731'),
('Minnesota Vikings', 'Minnesota', 'Vikings', 'MIN', 16, 'NFL', '#4F2683'),

-- NFC South
('Atlanta Falcons', 'Atlanta', 'Falcons', 'ATL', 1, 'NFL', '#A71930'),
('Carolina Panthers', 'Carolina', 'Panthers', 'CAR', 29, 'NFL', '#0085CA'),
('New Orleans Saints', 'New Orleans', 'Saints', 'NO', 18, 'NFL', '#D3BC8D'),
('Tampa Bay Buccaneers', 'Tampa Bay', 'Buccaneers', 'TB', 27, 'NFL', '#D50A0A'),

-- NFC West
('Arizona Cardinals', 'Arizona', 'Cardinals', 'ARI', 22, 'NFL', '#97233F'),
('Los Angeles Rams', 'Los Angeles', 'Rams', 'LAR', 14, 'NFL', '#003594'),
('San Francisco 49ers', 'San Francisco', '49ers', 'SF', 25, 'NFL', '#AA0000'),
('Seattle Seahawks', 'Seattle', 'Seahawks', 'SEA', 26, 'NFL', '#002244');

-- ============================================================================
-- SEED DATA: NHL TEAMS
-- ============================================================================

INSERT INTO teams (full_name, city, team_name, team_abbreviation, espn_id, sport, color) VALUES
-- Atlantic Division
('Boston Bruins', 'Boston', 'Bruins', 'BOS', 1, 'NHL', '#FFB81C'),
('Buffalo Sabres', 'Buffalo', 'Sabres', 'BUF', 2, 'NHL', '#002654'),
('Detroit Red Wings', 'Detroit', 'Red Wings', 'DET', 5, 'NHL', '#CE1126'),
('Florida Panthers', 'Florida', 'Panthers', 'FLA', 26, 'NHL', '#041E42'),
('Montreal Canadiens', 'Montreal', 'Canadiens', 'MTL', 8, 'NHL', '#AF1E2D'),
('Ottawa Senators', 'Ottawa', 'Senators', 'OTT', 9, 'NHL', '#C52032'),
('Tampa Bay Lightning', 'Tampa Bay', 'Lightning', 'TBL', 14, 'NHL', '#002868'),
('Toronto Maple Leafs', 'Toronto', 'Maple Leafs', 'TOR', 10, 'NHL', '#00205B'),

-- Metropolitan Division
('Carolina Hurricanes', 'Carolina', 'Hurricanes', 'CAR', 7, 'NHL', '#CC0000'),
('Columbus Blue Jackets', 'Columbus', 'Blue Jackets', 'CBJ', 29, 'NHL', '#002654'),
('New Jersey Devils', 'New Jersey', 'Devils', 'NJD', 11, 'NHL', '#CE1126'),
('New York Islanders', 'New York', 'Islanders', 'NYI', 12, 'NHL', '#00539B'),
('New York Rangers', 'New York', 'Rangers', 'NYR', 13, 'NHL', '#0038A8'),
('Philadelphia Flyers', 'Philadelphia', 'Flyers', 'PHI', 15, 'NHL', '#F74902'),
('Pittsburgh Penguins', 'Pittsburgh', 'Penguins', 'PIT', 16, 'NHL', '#FCB514'),
('Washington Capitals', 'Washington', 'Capitals', 'WSH', 23, 'NHL', '#C8102E'),

-- Central Division
('Arizona Coyotes', 'Utah', 'Hockey Club', 'UTA', 53, 'NHL', '#8C2633'),
('Chicago Blackhawks', 'Chicago', 'Blackhawks', 'CHI', 4, 'NHL', '#CF0A2C'),
('Colorado Avalanche', 'Colorado', 'Avalanche', 'COL', 17, 'NHL', '#6F263D'),
('Dallas Stars', 'Dallas', 'Stars', 'DAL', 18, 'NHL', '#006847'),
('Minnesota Wild', 'Minnesota', 'Wild', 'MIN', 30, 'NHL', '#154734'),
('Nashville Predators', 'Nashville', 'Predators', 'NSH', 28, 'NHL', '#FFB81C'),
('St. Louis Blues', 'St. Louis', 'Blues', 'STL', 19, 'NHL', '#002F87'),
('Winnipeg Jets', 'Winnipeg', 'Jets', 'WPG', 52, 'NHL', '#041E42'),

-- Pacific Division
('Anaheim Ducks', 'Anaheim', 'Ducks', 'ANA', 24, 'NHL', '#F47A38'),
('Calgary Flames', 'Calgary', 'Flames', 'CGY', 20, 'NHL', '#C8102E'),
('Edmonton Oilers', 'Edmonton', 'Oilers', 'EDM', 22, 'NHL', '#041E42'),
('Los Angeles Kings', 'Los Angeles', 'Kings', 'LAK', 6, 'NHL', '#111111'),
('San Jose Sharks', 'San Jose', 'Sharks', 'SJS', 25, 'NHL', '#006D75'),
('Seattle Kraken', 'Seattle', 'Kraken', 'SEA', 54, 'NHL', '#001628'),
('Vancouver Canucks', 'Vancouver', 'Canucks', 'VAN', 21, 'NHL', '#00205B'),
('Vegas Golden Knights', 'Vegas', 'Golden Knights', 'VGK', 51, 'NHL', '#B4975A');

-- ============================================================================
-- INITIALIZE TEAM PRICES (set all to $10 initial price)
-- ============================================================================

INSERT INTO team_prices (team_id, championship_win_probability, current_price, expected_wins)
SELECT
  id,
  0.03125,  -- 1/32 default probability
  10.00,    -- $10 initial price
  8.5       -- 8.5 expected wins (NFL default)
FROM teams
WHERE sport = 'NFL';

INSERT INTO team_prices (team_id, championship_win_probability, current_price, expected_wins)
SELECT
  id,
  0.03125,  -- 1/32 default probability
  10.00,    -- $10 initial price
  41.0      -- 41 expected wins (NHL default for 82-game season)
FROM teams
WHERE sport = 'NHL';

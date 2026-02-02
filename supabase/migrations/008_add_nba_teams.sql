-- ============================================================================
-- ADD NBA TEAMS
-- ============================================================================

INSERT INTO teams (full_name, city, team_name, team_abbreviation, sport, color) VALUES
('Atlanta Hawks', 'Atlanta', 'Hawks', 'ATL', 'NBA', '#E03A3E'),
('Boston Celtics', 'Boston', 'Celtics', 'BOS', 'NBA', '#007A33'),
('Brooklyn Nets', 'Brooklyn', 'Nets', 'BKN', 'NBA', '#000000'),
('Charlotte Hornets', 'Charlotte', 'Hornets', 'CHA', 'NBA', '#1D1160'),
('Chicago Bulls', 'Chicago', 'Bulls', 'CHI', 'NBA', '#CE1141'),
('Cleveland Cavaliers', 'Cleveland', 'Cavaliers', 'CLE', 'NBA', '#860038'),
('Dallas Mavericks', 'Dallas', 'Mavericks', 'DAL', 'NBA', '#00538C'),
('Denver Nuggets', 'Denver', 'Nuggets', 'DEN', 'NBA', '#0E2240'),
('Detroit Pistons', 'Detroit', 'Pistons', 'DET', 'NBA', '#C8102E'),
('Golden State Warriors', 'San Francisco', 'Warriors', 'GSW', 'NBA', '#1D428A'),
('Houston Rockets', 'Houston', 'Rockets', 'HOU', 'NBA', '#CE1141'),
('Indiana Pacers', 'Indianapolis', 'Pacers', 'IND', 'NBA', '#002D62'),
('Los Angeles Clippers', 'Los Angeles', 'Clippers', 'LAC', 'NBA', '#C8102E'),
('Los Angeles Lakers', 'Los Angeles', 'Lakers', 'LAL', 'NBA', '#552583'),
('Memphis Grizzlies', 'Memphis', 'Grizzlies', 'MEM', 'NBA', '#5D76A9'),
('Miami Heat', 'Miami', 'Heat', 'MIA', 'NBA', '#98002E'),
('Milwaukee Bucks', 'Milwaukee', 'Bucks', 'MIL', 'NBA', '#00471B'),
('Minnesota Timberwolves', 'Minneapolis', 'Timberwolves', 'MIN', 'NBA', '#0C2340'),
('New Orleans Pelicans', 'New Orleans', 'Pelicans', 'NOP', 'NBA', '#0C2340'),
('New York Knicks', 'New York', 'Knicks', 'NYK', 'NBA', '#006BB6'),
('Oklahoma City Thunder', 'Oklahoma City', 'Thunder', 'OKC', 'NBA', '#007AC1'),
('Orlando Magic', 'Orlando', 'Magic', 'ORL', 'NBA', '#0077C0'),
('Philadelphia 76ers', 'Philadelphia', '76ers', 'PHI', 'NBA', '#006BB6'),
('Phoenix Suns', 'Phoenix', 'Suns', 'PHX', 'NBA', '#1D1160'),
('Portland Trail Blazers', 'Portland', 'Trail Blazers', 'POR', 'NBA', '#E03A3E'),
('Sacramento Kings', 'Sacramento', 'Kings', 'SAC', 'NBA', '#5A2D81'),
('San Antonio Spurs', 'San Antonio', 'Spurs', 'SAS', 'NBA', '#C4CED4'),
('Toronto Raptors', 'Toronto', 'Raptors', 'TOR', 'NBA', '#CE1141'),
('Utah Jazz', 'Salt Lake City', 'Jazz', 'UTA', 'NBA', '#002B5C'),
('Washington Wizards', 'Washington', 'Wizards', 'WAS', 'NBA', '#002B5C');

-- Initialize team prices for NBA teams
INSERT INTO team_prices (team_id, championship_win_probability, current_price)
SELECT
  id,
  0.0333,  -- ~1/30 default probability
  10.00
FROM teams
WHERE sport = 'NBA';

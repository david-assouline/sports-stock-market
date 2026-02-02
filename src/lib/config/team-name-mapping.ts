/**
 * Team Name Mapping
 *
 * Maps team names from The Odds API to database full_name values.
 * The Odds API uses slightly different team names in some cases.
 */

// NHL team name mappings (API name -> DB full_name)
export const NHL_TEAM_NAME_MAP: Record<string, string> = {
  'Montréal Canadiens': 'Montreal Canadiens',
  'St Louis Blues': 'St. Louis Blues',
}

// NFL team name mappings (API name -> DB full_name)
export const NFL_TEAM_NAME_MAP: Record<string, string> = {
  // Add mappings as discovered
}

/**
 * Normalize a team name from The Odds API to match the database full_name
 */
export function normalizeTeamName(apiName: string, sportTitle: string): string {
  if (sportTitle === 'NHL') {
    return NHL_TEAM_NAME_MAP[apiName] ?? apiName
  }
  if (sportTitle === 'NFL') {
    return NFL_TEAM_NAME_MAP[apiName] ?? apiName
  }
  return apiName
}

/**
 * Team Name Mapping
 *
 * Maps team names from The Odds API to database full_name values.
 * The Odds API uses slightly different team names in some cases.
 */

// NHL team name mappings (API name -> DB full_name)
// Note: DB now matches Odds API exactly, no mappings needed
export const NHL_TEAM_NAME_MAP: Record<string, string> = {}

// NFL team name mappings (API name -> DB full_name)
export const NFL_TEAM_NAME_MAP: Record<string, string> = {
  // Add mappings as discovered
}

// MLB team name mappings (API name -> DB full_name)
// "Athletics" matches DB full_name directly — no mappings needed
export const MLB_TEAM_NAME_MAP: Record<string, string> = {}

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
  if (sportTitle === 'MLB') {
    return MLB_TEAM_NAME_MAP[apiName] ?? apiName
  }
  return apiName
}

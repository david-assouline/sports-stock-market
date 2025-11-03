/**
 * GLOBAL SPORT CONFIGURATION
 *
 * Central configuration for all sport-specific settings including:
 * - Dividend amounts per win
 * - Championship payouts
 * - House edge for pricing
 * - API endpoints for odds
 *
 * This configuration is used by:
 * - Team pricing service (src/lib/services/team-pricing.ts)
 * - Dividend processing (src/lib/db/dividend.ts)
 * - Game sync (src/lib/services/espn-sync.ts)
 */

import type { Sport } from '@/lib/db/types'

export interface SportConfig {
  sport: Sport
  // Dividend settings
  dividend_per_win: number // Amount paid per win to shareholders
  championship_payout: number // Payout if team wins championship
  house_edge: number // Multiplier for pricing calculations (0.95 = 5% house edge)
  // API endpoints
  oddsApiKey: string // The Odds API sport key
  oddsApiUrl: string // Full URL for championship odds
  espnApiPath: string // ESPN API path (e.g., 'football/nfl' or 'hockey/nhl')
}

const ODDS_API_KEY = process.env.ODDS_API_KEY || ''

export const SPORT_CONFIGS: Record<Sport, SportConfig> = {
  NFL: {
    sport: 'NFL',
    dividend_per_win: 2.0,
    championship_payout: 100.0,
    house_edge: 0.95,
    oddsApiKey: 'americanfootball_nfl_super_bowl_winner',
    oddsApiUrl: `https://api.the-odds-api.com/v4/sports/americanfootball_nfl_super_bowl_winner/odds/?apiKey=${ODDS_API_KEY}&regions=us&oddsFormat=decimal&bookmakers=fanduel`,
    espnApiPath: 'football/nfl',
  },
  NHL: {
    sport: 'NHL',
    dividend_per_win: 0.35,
    championship_payout: 100.0,
    house_edge: 0.95,
    oddsApiKey: 'icehockey_nhl_championship_winner',
    oddsApiUrl: `https://api.the-odds-api.com/v4/sports/icehockey_nhl_championship_winner/odds/?apiKey=${ODDS_API_KEY}&regions=us&oddsFormat=decimal&bookmakers=fanduel`,
    espnApiPath: 'hockey/nhl',
  },
  NBA: {
    sport: 'NBA',
    dividend_per_win: 0.5,
    championship_payout: 100.0,
    house_edge: 0.95,
    oddsApiKey: 'basketball_nba_championship_winner',
    oddsApiUrl: `https://api.the-odds-api.com/v4/sports/basketball_nba_championship_winner/odds/?apiKey=${ODDS_API_KEY}&regions=us&oddsFormat=decimal&bookmakers=fanduel`,
    espnApiPath: 'basketball/nba',
  },
}

/**
 * Get configuration for a specific sport
 */
export function getSportConfig(sport: Sport): SportConfig {
  const config = SPORT_CONFIGS[sport]
  if (!config) {
    throw new Error(`No configuration found for sport: ${sport}`)
  }
  return config
}

/**
 * Get all supported sports
 */
export function getSupportedSports(): Sport[] {
  return Object.keys(SPORT_CONFIGS) as Sport[]
}

/**
 * Get all active sport configurations (currently just NFL and NHL)
 */
export function getActiveSportConfigs(): SportConfig[] {
  // For now, only NFL and NHL are active
  return [SPORT_CONFIGS.NFL, SPORT_CONFIGS.NHL]
}

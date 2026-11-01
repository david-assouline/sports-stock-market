/**
 * GLOBAL SPORT CONFIGURATION
 *
 * Central configuration for all sport-specific settings including:
 * - Championship payouts
 * - House edge for pricing
 * - API endpoints for odds
 *
 * This configuration is used by:
 * - Team pricing service (src/lib/services/team-pricing.ts)
 * - Game sync (src/lib/services/odds-api-sync.ts)
 */

import type { Sport } from '@/lib/supabase/types'

export interface SportConfig {
  sport: Sport
  isActive: boolean // Toggle for off-season management
  championship_payout: number // Payout if team wins championship
  // Share of the cost a player gets back on average: price = odds × payout ÷
  // house_edge, so 0.95 means a whole sport costs about 105 and pays 100 (a
  // 5% house edge). Multiplying instead (before 2026-11-01) handed players 5%.
  house_edge: number
  // API endpoints
  oddsApiKey: string // The Odds API sport key for championship odds
  oddsApiUrl: string // Full URL for championship odds
  oddsApiScoresKey: string // The Odds API sport key for scores (e.g., 'icehockey_nhl')
}

/**
 * Odds API keys: ODDS_API_KEY on UTC days 1–15, ODDS_API_KEY_2 on days
 * 16–end. The active key comes first, then the other one as a fallback for
 * when the active key is rejected (401) or out of credits (429). Unset keys
 * are left out.
 */
export function getOddsApiKeys(): string[] {
  const first = process.env.ODDS_API_KEY ?? ''
  const second = process.env.ODDS_API_KEY_2 ?? ''
  const ordered =
    new Date().getUTCDate() <= 15 ? [first, second] : [second, first]
  return ordered.filter(Boolean)
}

/** Statuses where the other key may still work. */
export const ODDS_API_KEY_RETRY_STATUSES = new Set([401, 429])

export const SPORT_CONFIGS: Record<Sport, SportConfig> = {
  NFL: {
    sport: 'NFL',

    isActive: true,
    championship_payout: 100.0,
    house_edge: 0.95,
    oddsApiKey: 'americanfootball_nfl_super_bowl_winner',
    oddsApiUrl: `https://api.the-odds-api.com/v4/sports/americanfootball_nfl_super_bowl_winner/odds/?apiKey=__KEY__&regions=us&oddsFormat=decimal`,
    oddsApiScoresKey: 'americanfootball_nfl',
  },
  NHL: {
    sport: 'NHL',
    isActive: true,
    championship_payout: 100.0,
    house_edge: 0.95,
    oddsApiKey: 'icehockey_nhl_championship_winner',
    oddsApiUrl: `https://api.the-odds-api.com/v4/sports/icehockey_nhl_championship_winner/odds/?apiKey=__KEY__&regions=us&oddsFormat=decimal`,
    oddsApiScoresKey: 'icehockey_nhl',
  },
  NBA: {
    sport: 'NBA',
    isActive: true,
    championship_payout: 100.0,
    house_edge: 0.95,
    oddsApiKey: 'basketball_nba_championship_winner',
    oddsApiUrl: `https://api.the-odds-api.com/v4/sports/basketball_nba_championship_winner/odds/?apiKey=__KEY__&regions=us&oddsFormat=decimal`,
    oddsApiScoresKey: 'basketball_nba',
  },
  MLB: {
    sport: 'MLB',
    // Off since the 2026 World Series was paid out (Brewers, 2026-10-28).
    // Turn back on, together with sport_settings, when 2027 futures are listed.
    isActive: false,
    championship_payout: 100.0,
    house_edge: 0.95,
    oddsApiKey: 'baseball_mlb_world_series_winner',
    oddsApiUrl: `https://api.the-odds-api.com/v4/sports/baseball_mlb_world_series_winner/odds/?apiKey=__KEY__&regions=us&oddsFormat=decimal`,
    oddsApiScoresKey: 'baseball_mlb',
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
 * Get all active sport configurations based on isActive flag
 */
export function getActiveSportConfigs(): SportConfig[] {
  return Object.values(SPORT_CONFIGS).filter((config) => config.isActive)
}

/**
 * Get list of active sport names
 */
export function getActiveSports(): Sport[] {
  return getActiveSportConfigs().map((config) => config.sport)
}

/**
 * Check if a specific sport is currently active
 */
export function isSportActive(sport: Sport): boolean {
  return SPORT_CONFIGS[sport]?.isActive ?? false
}

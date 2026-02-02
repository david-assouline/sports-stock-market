/**
 * ODDS API SYNC SERVICE
 *
 * Syncs game data from The Odds API to the database
 */

import { upsertGame } from '@/lib/supabase/repositories/game'
import type { GameInsert, GameScore } from '@/lib/supabase/types'

export interface OddsApiSyncResult {
  created: number
  updated: number
  unchanged: number
  errors: string[]
}

// Response types from The Odds API
interface OddsApiScore {
  name: string
  score: string
}

interface OddsApiGame {
  id: string
  sport_key: string
  sport_title: string
  commence_time: string
  completed: boolean
  home_team: string
  away_team: string
  scores: OddsApiScore[] | null
  last_update: string | null
}

// Sport key mapping for The Odds API scores endpoint
export const ODDS_API_SPORT_KEYS: Record<string, string> = {
  NHL: 'icehockey_nhl',
  NFL: 'americanfootball_nfl',
  NBA: 'basketball_nba',
}

/**
 * Fetch games from The Odds API and sync to database
 *
 * @param sportKey - The Odds API sport key (e.g., 'icehockey_nhl')
 * @param daysFrom - Number of days back to fetch (default: 1)
 */
export async function syncGamesFromOddsApi(
  sportKey: string,
  daysFrom: number = 1
): Promise<OddsApiSyncResult> {
  const result: OddsApiSyncResult = {
    created: 0,
    updated: 0,
    unchanged: 0,
    errors: [],
  }

  const apiKey = process.env.ODDS_API_KEY

  if (!apiKey) {
    result.errors.push('ODDS_API_KEY environment variable not set')
    return result
  }

  try {
    const url = `https://api.the-odds-api.com/v4/sports/${sportKey}/scores/?daysFrom=${daysFrom}&apiKey=${apiKey}`

    console.log(`[ODDS-SYNC] Fetching games from: ${sportKey}`)

    const response = await fetch(url)

    if (!response.ok) {
      const errorText = await response.text()
      result.errors.push(
        `API request failed: ${response.status} - ${errorText}`
      )
      return result
    }

    // Log remaining API requests
    const remainingRequests = response.headers.get('x-requests-remaining')
    const usedRequests = response.headers.get('x-requests-used')
    console.log(
      `[ODDS-SYNC] API quota: ${remainingRequests} remaining, ${usedRequests} used`
    )

    const games: OddsApiGame[] = await response.json()

    console.log(`[ODDS-SYNC] Received ${games.length} games`)

    for (const game of games) {
      try {
        // Map API response directly to database schema
        const gameData: GameInsert = {
          id: game.id,
          sport_title: game.sport_title,
          commence_time: game.commence_time,
          completed: game.completed,
          home_team: game.home_team,
          away_team: game.away_team,
          scores: game.scores as GameScore[] | null,
          last_update: game.last_update,
        }

        const upsertResult = await upsertGame(gameData)

        if (upsertResult.created) {
          result.created++
        } else if (upsertResult.updated) {
          result.updated++
        } else {
          result.unchanged++
        }
      } catch (gameError) {
        const errorMessage =
          gameError instanceof Error ? gameError.message : 'Unknown error'
        result.errors.push(`Error processing game ${game.id}: ${errorMessage}`)
      }
    }
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown error'
    result.errors.push(`Sync failed: ${errorMessage}`)
  }

  return result
}

/**
 * Get the sport key for The Odds API from our internal sport name
 */
export function getOddsApiSportKey(sport: string): string | undefined {
  return ODDS_API_SPORT_KEYS[sport]
}

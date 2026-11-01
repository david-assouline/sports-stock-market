/**
 * ODDS API SYNC SERVICE
 *
 * Syncs game data from The Odds API to the database
 */

import { createClient } from '@supabase/supabase-js'
import {
  getOddsApiKeys,
  ODDS_API_KEY_RETRY_STATUSES,
} from '@/lib/config/sports'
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
  MLB: 'baseball_mlb',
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

  const keys = getOddsApiKeys()
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!keys.length) {
    result.errors.push('ODDS_API_KEY and ODDS_API_KEY_2 are not set')
    return result
  }

  if (!supabaseUrl || !supabaseServiceKey) {
    result.errors.push('Supabase environment variables not set')
    return result
  }

  // Use service role key to bypass RLS
  const supabase = createClient(supabaseUrl, supabaseServiceKey)

  try {
    let response!: Response
    for (const [i, key] of keys.entries()) {
      response = await fetch(
        `https://api.the-odds-api.com/v4/sports/${sportKey}/scores/?daysFrom=${daysFrom}&apiKey=${key}`
      )
      if (
        !ODDS_API_KEY_RETRY_STATUSES.has(response.status) ||
        i === keys.length - 1
      )
        break
    }

    if (!response.ok) {
      const errorText = await response.text()
      result.errors.push(
        `API request failed: ${response.status} - ${errorText}`
      )
      return result
    }

    const games: OddsApiGame[] = await response.json()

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

        // Check if game exists
        const { data: existing } = await supabase
          .from('games')
          .select('id, commence_time, completed, scores, last_update')
          .eq('id', game.id)
          .single()

        if (existing) {
          // Check if anything actually changed
          // A postponed or rescheduled game moves its start; team locks are
          // timed from it. Compared as instants: the database and the API
          // format the same time differently (+00:00 vs Z).
          const moved =
            Date.parse(existing.commence_time) !==
            Date.parse(gameData.commence_time)
          const hasChanges =
            moved ||
            existing.completed !== gameData.completed ||
            existing.last_update !== gameData.last_update ||
            JSON.stringify(existing.scores) !== JSON.stringify(gameData.scores)

          if (!hasChanges) {
            result.unchanged++
            continue
          }

          // Update existing game
          const { error } = await supabase
            .from('games')
            .update({
              commence_time: gameData.commence_time,
              completed: gameData.completed,
              scores: gameData.scores,
              last_update: gameData.last_update,
            })
            .eq('id', gameData.id)

          if (error) {
            console.error('[ODDS-SYNC] Error updating game:', error)
            result.errors.push(
              `Error updating game ${game.id}: ${error.message}`
            )
          } else {
            result.updated++
          }
        } else {
          // Create new game
          const { error } = await supabase.from('games').insert(gameData)

          if (error) {
            console.error('[ODDS-SYNC] Error creating game:', error)
            result.errors.push(
              `Error creating game ${game.id}: ${error.message}`
            )
          } else {
            result.created++
          }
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

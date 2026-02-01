/**
 * ESPN API SYNC SERVICE
 *
 * Handles syncing game data from ESPN API to PostgreSQL for multiple sports
 */

import { createClient } from '@supabase/supabase-js'
import { getSportConfig } from '@/lib/config/sports'
import type { Sport, Game, Team, GameInsert } from '@/lib/supabase/types'

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export interface ESPNSyncResult {
  created: number
  updated: number
  unchanged: number
  skipped: number
  errors: string[]
}

interface ESPNTeam {
  id: string
  displayName: string
  abbreviation: string
}

interface ESPNCompetitor {
  team: ESPNTeam
  homeAway: 'home' | 'away'
  score?: string
  winner?: boolean
}

interface ESPNCompetition {
  id: string
  date: string
  competitors: ESPNCompetitor[]
  status: {
    type: {
      completed: boolean
      state: string
    }
  }
}

interface ESPNEvent {
  id: string
  date: string
  competitions: ESPNCompetition[]
}

interface ESPNResponse {
  events: ESPNEvent[]
}

// ============================================================================
// ESPN SYNC
// ============================================================================

/**
 * Sync games from ESPN API for specified sport, season, season type, and weeks
 * Uses Supabase client to upsert game data
 */
export async function syncGamesFromESPN(
  sport: Sport,
  season: number,
  seasonType: number,
  weeks: number[]
): Promise<ESPNSyncResult> {
  const sportConfig = getSportConfig(sport)

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Supabase configuration not found')
  }

  // Use service role key for server-side operations
  const supabase = createClient(supabaseUrl, supabaseServiceKey)

  const result: ESPNSyncResult = {
    created: 0,
    updated: 0,
    unchanged: 0,
    skipped: 0,
    errors: [],
  }

  try {
    // Get all teams for this sport to map ESPN IDs
    const { data: teamsData, error: teamsError } = await supabase
      .from('teams')
      .select('id, espn_id, full_name')
      .eq('sport', sport)

    if (teamsError) {
      throw new Error(`Failed to fetch teams: ${teamsError.message}`)
    }

    const teams = teamsData as Pick<Team, 'id' | 'espn_id' | 'full_name'>[]
    const teamIdByEspnId = new Map(
      teams.map((t) => [t.espn_id.toString(), t.id])
    )

    // Sync each week
    for (const week of weeks) {
      try {
        const url = `https://site.api.espn.com/apis/site/v2/sports/${sportConfig.espnApiPath}/scoreboard?seasontype=${seasonType}&week=${week}&dates=${season}`
        const response = await fetch(url)

        if (!response.ok) {
          result.errors.push(`Failed to fetch week ${week}: ${response.status}`)
          continue
        }

        const data: ESPNResponse = await response.json()

        if (!data.events || data.events.length === 0) {
          continue
        }

        // Process each game
        for (const event of data.events) {
          try {
            const competition = event.competitions[0]
            if (!competition) {
              result.skipped++
              continue
            }

            const homeCompetitor = competition.competitors.find(
              (c) => c.homeAway === 'home'
            )
            const awayCompetitor = competition.competitors.find(
              (c) => c.homeAway === 'away'
            )

            if (!homeCompetitor || !awayCompetitor) {
              result.skipped++
              continue
            }

            const homeTeamId = teamIdByEspnId.get(homeCompetitor.team.id)
            const awayTeamId = teamIdByEspnId.get(awayCompetitor.team.id)

            if (!homeTeamId || !awayTeamId) {
              result.skipped++
              continue
            }

            // Determine game status
            let status: 'SCHEDULED' | 'IN_PROGRESS' | 'FINAL' | 'CANCELLED' =
              'SCHEDULED'
            if (competition.status.type.completed) {
              status = 'FINAL'
            } else if (competition.status.type.state === 'in') {
              status = 'IN_PROGRESS'
            }

            // Determine winner
            let winnerTeamId: string | null = null
            if (status === 'FINAL') {
              if (homeCompetitor.winner) {
                winnerTeamId = homeTeamId
              } else if (awayCompetitor.winner) {
                winnerTeamId = awayTeamId
              }
            }

            const gameData: GameInsert = {
              sport,
              game_date: event.date,
              season_year: season,
              season_type: seasonType,
              week,
              home_team_id: homeTeamId,
              home_team_name: homeCompetitor.team.displayName,
              home_score: homeCompetitor.score
                ? parseInt(homeCompetitor.score, 10)
                : null,
              away_team_id: awayTeamId,
              away_team_name: awayCompetitor.team.displayName,
              away_score: awayCompetitor.score
                ? parseInt(awayCompetitor.score, 10)
                : null,
              winner_team_id: winnerTeamId,
              status,
              external_game_id: event.id,
            }

            // Upsert game
            const { data: existingGame } = await supabase
              .from('games')
              .select('id, status, home_score, away_score')
              .eq('external_game_id', event.id)
              .single()

            if (existingGame) {
              // Check if anything changed
              const existing = existingGame as Pick<
                Game,
                'id' | 'status' | 'home_score' | 'away_score'
              >
              if (
                existing.status === status &&
                existing.home_score === gameData.home_score &&
                existing.away_score === gameData.away_score
              ) {
                result.unchanged++
              } else {
                await supabase
                  .from('games')
                  .update(gameData)
                  .eq('id', existing.id)
                result.updated++
              }
            } else {
              await supabase.from('games').insert(gameData)
              result.created++
            }
          } catch (err) {
            result.errors.push(
              `Error processing game ${event.id}: ${err instanceof Error ? err.message : 'Unknown error'}`
            )
          }
        }
      } catch (err) {
        result.errors.push(
          `Error syncing week ${week}: ${err instanceof Error ? err.message : 'Unknown error'}`
        )
      }
    }
  } catch (err) {
    result.errors.push(
      `Sync failed: ${err instanceof Error ? err.message : 'Unknown error'}`
    )
  }

  return result
}

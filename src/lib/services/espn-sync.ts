/**
 * ESPN API SYNC SERVICE
 *
 * Handles syncing game data from ESPN API to MongoDB
 */

import { MongoClient, type ObjectId } from 'mongodb'

// ============================================================================
// CONSTANTS
// ============================================================================

const ESPN_API_BASE =
  'http://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard'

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

// ============================================================================
// ESPN SYNC
// ============================================================================

/**
 * Sync games from ESPN API for specified season, season type, and weeks
 * Uses direct MongoDB client connection to upsert game data
 */
export async function syncGamesFromESPN(
  season: number,
  seasonType: number,
  weeks: number[]
): Promise<ESPNSyncResult> {
  const MONGODB_URI = process.env.MONGODB_URI
  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI not configured')
  }

  const client = new MongoClient(MONGODB_URI)

  try {
    await client.connect()
    // Extract database name from connection string
    const dbMatch = MONGODB_URI.match(/\/([^/?]+)(\?|$)/)
    const dbName = dbMatch ? dbMatch[1] : 'sports-stock-market'
    const db = client.db(dbName)

    // Build team mapping (ESPN ID -> MongoDB ObjectId)
    const teams = await db.collection('teams').find({}).toArray()
    const teamMapping: Record<number, ObjectId> = {}
    for (const team of teams) {
      if (team.espn_id) {
        teamMapping[team.espn_id] = team._id
      }
    }

    let totalCreated = 0
    let totalUpdated = 0
    let totalUnchanged = 0
    let totalSkipped = 0
    const errors: string[] = []

    for (const week of weeks) {
      try {
        const url = `${ESPN_API_BASE}?dates=${season}&seasontype=${seasonType}&week=${week}`
        console.log(`[ESPN_SYNC] Fetching week ${week}: ${url}`)

        const response = await fetch(url)
        if (!response.ok) {
          errors.push(`Week ${week}: HTTP ${response.status}`)
          continue
        }

        const data = await response.json()
        const events = data.events || []

        for (const event of events) {
          try {
            const competition = event.competitions?.[0]
            if (!competition) continue

            const competitors = competition.competitors || []
            const homeTeam = competitors.find(
              (c: { homeAway: string }) => c.homeAway === 'home'
            )
            const awayTeam = competitors.find(
              (c: { homeAway: string }) => c.homeAway === 'away'
            )

            if (!homeTeam || !awayTeam) {
              totalSkipped++
              continue
            }

            // Map ESPN IDs to MongoDB ObjectIds
            const homeTeamId = teamMapping[parseInt(homeTeam.team.id)]
            const awayTeamId = teamMapping[parseInt(awayTeam.team.id)]

            if (!homeTeamId || !awayTeamId) {
              totalSkipped++
              continue
            }

            // Determine winner
            let winnerTeamId = null
            if (competition.status?.type?.completed) {
              const homeScore = parseInt(homeTeam.score || 0)
              const awayScore = parseInt(awayTeam.score || 0)

              if (homeScore > awayScore) {
                winnerTeamId = homeTeamId
              } else if (awayScore > homeScore) {
                winnerTeamId = awayTeamId
              }
            }

            // Map ESPN status to our status
            let status = 'SCHEDULED'
            const espnStatus = competition.status?.type?.name
            if (espnStatus === 'STATUS_FINAL') {
              status = 'FINAL'
            } else if (espnStatus === 'STATUS_IN_PROGRESS') {
              status = 'IN_PROGRESS'
            }

            // Upsert game
            const result = await db.collection('games').updateOne(
              { externalGameId: event.id },
              {
                $set: {
                  sport: 'NFL',
                  externalGameId: event.id,
                  seasonYear: event.season?.year || season,
                  seasonType: event.season?.type || seasonType,
                  week: event.week?.number || week,
                  gameDate: new Date(event.date || competition.date),
                  homeTeamId: homeTeamId,
                  homeTeamName: homeTeam.team.displayName || homeTeam.team.name,
                  homeScore: parseInt(homeTeam.score || 0),
                  awayTeamId: awayTeamId,
                  awayTeamName: awayTeam.team.displayName || awayTeam.team.name,
                  awayScore: parseInt(awayTeam.score || 0),
                  winnerTeamId: winnerTeamId,
                  status: status,
                  dividendAmount: 2.0,
                  updatedAt: new Date(),
                },
                $setOnInsert: {
                  createdAt: new Date(),
                  dividendProcessed: false,
                },
              },
              { upsert: true }
            )

            if (result.upsertedCount > 0) {
              totalCreated++
            } else if (result.modifiedCount > 0) {
              totalUpdated++
            } else {
              totalUnchanged++
            }
          } catch (gameError) {
            const msg =
              gameError instanceof Error ? gameError.message : 'Unknown error'
            errors.push(`Game ${event.id}: ${msg}`)
            totalSkipped++
          }
        }
      } catch (weekError) {
        const msg =
          weekError instanceof Error ? weekError.message : 'Unknown error'
        errors.push(`Week ${week}: ${msg}`)
      }
    }

    return {
      created: totalCreated,
      updated: totalUpdated,
      unchanged: totalUnchanged,
      skipped: totalSkipped,
      errors,
    }
  } finally {
    await client.close()
  }
}

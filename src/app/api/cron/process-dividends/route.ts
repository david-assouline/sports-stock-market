import { type NextRequest, NextResponse } from 'next/server'
import { MongoClient, type ObjectId } from 'mongodb'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300 // Allow up to 5 minutes for syncing games and processing dividends

// ============================================================================
// AUTHENTICATION
// ============================================================================

function isValidCronRequest(request: NextRequest): boolean {
  const authHeader = request.headers.get('authorization')

  // Vercel Cron sends: Authorization: Bearer <CRON_SECRET>
  if (!authHeader) {
    console.error('[CRON] No authorization header found')
    return false
  }

  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret) {
    console.error('[CRON] CRON_SECRET environment variable not set')
    return false
  }

  const expectedAuth = `Bearer ${cronSecret}`

  if (authHeader !== expectedAuth) {
    console.error('[CRON] Invalid authorization token')
    return false
  }

  return true
}

// ============================================================================
// ESPN API SYNC
// ============================================================================

const ESPN_API_BASE =
  'http://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard'

interface ESPNSyncResult {
  created: number
  updated: number
  unchanged: number
  skipped: number
  errors: string[]
}

async function syncGamesFromESPN(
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
        console.log(`[CRON] Fetching week ${week}: ${url}`)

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

// ============================================================================
// ROUTE HANDLER
// ============================================================================

export async function GET(request: NextRequest) {
  const startTime = Date.now()

  if (!isValidCronRequest(request)) {
    return NextResponse.json(
      { error: 'Unauthorized - Invalid or missing CRON_SECRET' },
      { status: 401 }
    )
  }

  try {
    console.log('[CRON] Starting game sync and dividend processing...')

    // Step 1: Sync games from ESPN
    const season = 2025
    const seasonType = 2 // Regular season
    const weeks = Array.from({ length: 18 }, (_, i) => i + 1)

    console.log(
      `[CRON] Syncing season ${season}, type ${seasonType}, weeks: ${weeks.join(', ')}`
    )

    const syncResult = await syncGamesFromESPN(season, seasonType, weeks)

    console.log(
      `[CRON] Sync complete: ${syncResult.created} created, ${syncResult.updated} updated, ${syncResult.skipped} skipped`
    )

    // Step 2: Update team locks based on upcoming/ongoing games
    console.log('[CRON] Updating team lock statuses...')
    const { updateTeamLocks } = await import('@/lib/db/team-lock')
    const lockResult1 = await updateTeamLocks()
    console.log(
      `[CRON] Team locks updated: ${lockResult1.teamsLocked} locked, ${lockResult1.teamsUnlocked} unlocked`
    )

    // Step 3: Process dividends for newly completed games
    console.log('[CRON] Processing dividends for completed games...')
    const { processAllPendingDividends } = await import('@/lib/db/dividend')
    const dividendResult = await processAllPendingDividends()

    console.log(`[CRON] Dividends processed: ${dividendResult.processed} games`)

    // Step 4: Update team locks again (unlock teams whose dividends were just processed)
    console.log('[CRON] Updating team locks after dividend processing...')
    const lockResult2 = await updateTeamLocks()
    console.log(
      `[CRON] Final lock update: ${lockResult2.teamsLocked} locked, ${lockResult2.teamsUnlocked} unlocked`
    )

    if (dividendResult.errors && dividendResult.errors > 0) {
      console.error(`[CRON] ${dividendResult.errors} games failed to process`)
      dividendResult.results
        .filter((r) => !r.success)
        .forEach((r) => {
          console.error(`[CRON] Game ${r.gameId} error: ${r.error}`)
        })
    }

    const duration = Date.now() - startTime

    const response = {
      success: true,
      sync: {
        created: syncResult.created,
        updated: syncResult.updated,
        unchanged: syncResult.unchanged,
        skipped: syncResult.skipped,
        total: syncResult.created + syncResult.updated + syncResult.unchanged,
        errors: syncResult.errors,
      },
      teamLocks: {
        beforeDividends: {
          locked: lockResult1.teamsLocked,
          unlocked: lockResult1.teamsUnlocked,
        },
        afterDividends: {
          locked: lockResult2.teamsLocked,
          unlocked: lockResult2.teamsUnlocked,
        },
        errors: [...lockResult1.errors, ...lockResult2.errors],
      },
      dividends: {
        processed: dividendResult.processed,
        errors: dividendResult.errors,
        details: dividendResult.results.map((r) => ({
          gameId: r.gameId,
          success: r.success,
          recipients: r.recipients,
          totalPaid: r.totalPaid,
          reason: r.reason,
          error: r.error,
        })),
      },
      duration: `${duration}ms`,
      timestamp: new Date().toISOString(),
    }

    return NextResponse.json(response)
  } catch (error) {
    const duration = Date.now() - startTime
    console.error('[CRON] Fatal error after', duration, 'ms:', error)

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: `${duration}ms`,
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    )
  }
}

import { type NextRequest, NextResponse } from 'next/server'
import {
  isValidCronRequest,
  createErrorResponse,
  formatDuration,
} from '@/lib/cron-utils'
import {
  syncGamesFromOddsApi,
  type OddsApiSyncResult,
} from '@/lib/services/odds-api-sync'
import { getActiveSportConfigs } from '@/lib/config/sports'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300 // Allow up to 5 minutes for syncing games

export async function GET(request: NextRequest) {
  const startTime = Date.now()

  if (!isValidCronRequest(request)) {
    return NextResponse.json(
      { error: 'Unauthorized - Invalid or missing CRON_SECRET' },
      { status: 401 }
    )
  }

  try {
    console.log('[CRON] Starting game sync...')

    const activeSports = getActiveSportConfigs()
    const results: Record<string, OddsApiSyncResult> = {}

    for (const sportConfig of activeSports) {
      console.log(
        `[CRON] Syncing ${sportConfig.sport} games from The Odds API...`
      )

      const syncResult = await syncGamesFromOddsApi(
        sportConfig.oddsApiScoresKey,
        1 // Fetch games from the past 1 day
      )

      results[sportConfig.sport] = syncResult

      console.log(
        `[CRON] ${sportConfig.sport} sync complete: ${syncResult.created} created, ${syncResult.updated} updated, ${syncResult.unchanged} unchanged`
      )
    }

    // Combine sync results from all sports
    const syncResult = {
      created: Object.values(results).reduce((sum, r) => sum + r.created, 0),
      updated: Object.values(results).reduce((sum, r) => sum + r.updated, 0),
      unchanged: Object.values(results).reduce(
        (sum, r) => sum + r.unchanged,
        0
      ),
      errors: Object.values(results).flatMap((r) => r.errors),
    }

    const hasErrors = syncResult.errors.length > 0

    const response = {
      success: !hasErrors,
      sync: {
        created: syncResult.created,
        updated: syncResult.updated,
        unchanged: syncResult.unchanged,
        total: syncResult.created + syncResult.updated + syncResult.unchanged,
        errors: syncResult.errors,
      },
      duration: formatDuration(startTime),
      timestamp: new Date().toISOString(),
    }

    // A partial run shows as a failed cron, not a quiet 200.
    return NextResponse.json(response, { status: hasErrors ? 500 : 200 })
  } catch (error) {
    return createErrorResponse(error, startTime)
  }
}

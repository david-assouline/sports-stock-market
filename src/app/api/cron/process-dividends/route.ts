import { type NextRequest, NextResponse } from 'next/server'
import {
  isValidCronRequest,
  createErrorResponse,
  formatDuration,
} from '@/lib/cron-utils'
import { syncGamesFromESPN } from '@/lib/services/espn-sync'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300 // Allow up to 5 minutes for syncing games and processing dividends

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

    // Step 2: Process dividends for newly completed games
    console.log('[CRON] Processing dividends for completed games...')
    const { processAllPendingDividends } = await import('@/lib/db/dividend')
    const dividendResult = await processAllPendingDividends()

    console.log(`[CRON] Dividends processed: ${dividendResult.processed} games`)

    // Step 3: Update team locks (unlock teams whose dividends were just processed)
    console.log('[CRON] Updating team locks after dividend processing...')
    const { updateTeamLocks } = await import('@/lib/db/team-lock')
    const lockResult = await updateTeamLocks()
    console.log(
      `[CRON] Team locks updated: ${lockResult.teamsLocked} locked, ${lockResult.teamsUnlocked} unlocked`
    )

    if (dividendResult.errors && dividendResult.errors > 0) {
      console.error(`[CRON] ${dividendResult.errors} games failed to process`)
      dividendResult.results
        .filter((r) => !r.success)
        .forEach((r) => {
          console.error(`[CRON] Game ${r.gameId} error: ${r.error}`)
        })
    }

    // Calculate overall success based on all operations
    const hasErrors =
      syncResult.errors.length > 0 ||
      (dividendResult.errors || 0) > 0 ||
      lockResult.errors.length > 0

    const response = {
      success: !hasErrors,
      sync: {
        created: syncResult.created,
        updated: syncResult.updated,
        unchanged: syncResult.unchanged,
        skipped: syncResult.skipped,
        total: syncResult.created + syncResult.updated + syncResult.unchanged,
        errors: syncResult.errors,
      },
      teamLocks: {
        locked: lockResult.teamsLocked,
        unlocked: lockResult.teamsUnlocked,
        errors: lockResult.errors,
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
      duration: formatDuration(startTime),
      timestamp: new Date().toISOString(),
    }

    return NextResponse.json(response)
  } catch (error) {
    return createErrorResponse(error, startTime)
  }
}

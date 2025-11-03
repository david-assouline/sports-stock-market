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

    // Step 1: Sync games from ESPN for both NFL and NHL
    const seasonType = 2 // Regular season

    // NFL: 2025 season, 18 weeks
    const nflSeason = 2025
    const nflWeeks = Array.from({ length: 18 }, (_, i) => i + 1)

    console.log(
      `[CRON] Syncing NFL season ${nflSeason}, type ${seasonType}, weeks: ${nflWeeks.join(', ')}`
    )
    const nflSyncResult = await syncGamesFromESPN(
      'NFL',
      nflSeason,
      seasonType,
      nflWeeks
    )
    console.log(
      `[CRON] NFL sync complete: ${nflSyncResult.created} created, ${nflSyncResult.updated} updated, ${nflSyncResult.skipped} skipped`
    )

    // NHL: 2026 season (2025-26), weeks not relevant for hockey but ESPN API uses them
    const nhlSeason = 2026
    const nhlWeeks = Array.from({ length: 27 }, (_, i) => i + 1) // NHL has ~27 weeks in regular season

    console.log(
      `[CRON] Syncing NHL season ${nhlSeason}, type ${seasonType}, weeks: ${nhlWeeks.join(', ')}`
    )
    const nhlSyncResult = await syncGamesFromESPN(
      'NHL',
      nhlSeason,
      seasonType,
      nhlWeeks
    )
    console.log(
      `[CRON] NHL sync complete: ${nhlSyncResult.created} created, ${nhlSyncResult.updated} updated, ${nhlSyncResult.skipped} skipped`
    )

    // Combine sync results
    const syncResult = {
      created: nflSyncResult.created + nhlSyncResult.created,
      updated: nflSyncResult.updated + nhlSyncResult.updated,
      unchanged: nflSyncResult.unchanged + nhlSyncResult.unchanged,
      skipped: nflSyncResult.skipped + nhlSyncResult.skipped,
      errors: [...nflSyncResult.errors, ...nhlSyncResult.errors],
    }

    // Step 2: Process dividends for newly completed games
    console.log('[CRON] Processing dividends for completed games...')
    const { processAllPendingDividends } = await import('@/lib/db/dividend')
    const dividendResult = await processAllPendingDividends()

    console.log(`[CRON] Dividends processed: ${dividendResult.processed} games`)

    // Step 3: Unlock teams whose dividends were just processed
    console.log('[CRON] Unlocking teams after dividend processing...')
    const { unlockTeamsAfterDividends } = await import('@/lib/db/team-lock')
    const unlockResult = await unlockTeamsAfterDividends()
    console.log(`[CRON] Teams unlocked: ${unlockResult.teamsUnlocked}`)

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
      unlockResult.errors.length > 0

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
      teamUnlocks: {
        unlocked: unlockResult.teamsUnlocked,
        errors: unlockResult.errors,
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

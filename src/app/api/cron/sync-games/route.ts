import { type NextRequest, NextResponse } from 'next/server'
import {
  isValidCronRequest,
  createErrorResponse,
  formatDuration,
} from '@/lib/cron-utils'
import { syncGamesFromESPN } from '@/lib/services/espn-sync'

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

    // Sync games from ESPN for both NFL and NHL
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

    const hasErrors = syncResult.errors.length > 0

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
      duration: formatDuration(startTime),
      timestamp: new Date().toISOString(),
    }

    return NextResponse.json(response)
  } catch (error) {
    return createErrorResponse(error, startTime)
  }
}

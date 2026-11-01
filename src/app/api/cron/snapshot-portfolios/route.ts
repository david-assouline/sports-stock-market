import { type NextRequest, NextResponse } from 'next/server'
import { isValidCronRequest } from '@/lib/cron-utils'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60 // Allow up to 60 seconds for processing all users

export async function GET(request: NextRequest) {
  const startTime = Date.now()

  if (!isValidCronRequest(request)) {
    return NextResponse.json(
      { error: 'Unauthorized - Invalid or missing CRON_SECRET' },
      { status: 401 }
    )
  }

  try {
    // Step 1: Create portfolio snapshots
    const { createPortfolioSnapshots } =
      await import('@/lib/services/portfolio-snapshot')
    const snapshotResult = await createPortfolioSnapshots()

    // Step 2: Calculate rankings
    const { calculateRankings } =
      await import('@/lib/services/calculate-rankings')
    const rankingsResult = await calculateRankings()

    const duration = Date.now() - startTime
    console.log(
      `[CRON] Portfolio snapshots completed: ${snapshotResult.snapshotted} created, ${snapshotResult.skipped} skipped, ${snapshotResult.errors.length} errors in ${duration}ms`
    )

    if (snapshotResult.errors.length > 0 || rankingsResult.errors.length > 0) {
      console.error('[CRON] Snapshot errors:', snapshotResult.errors)
      console.error('[CRON] Rankings errors:', rankingsResult.errors)
    }

    const allErrors = [...snapshotResult.errors, ...rankingsResult.errors]

    const response = {
      success: allErrors.length === 0,
      message: `Created ${snapshotResult.snapshotted} snapshots for ${snapshotResult.totalUsers} users, ranked ${rankingsResult.ranked} users`,
      totalUsers: snapshotResult.totalUsers,
      snapshotsCreated: snapshotResult.snapshotted,
      skipped: snapshotResult.skipped,
      rankedUsers: rankingsResult.ranked,
      errors: allErrors.length > 0 ? allErrors : undefined,
      duration: `${duration}ms`,
      timestamp: new Date().toISOString(),
    }

    // A partial run shows as a failed cron, not a quiet 200.
    return NextResponse.json(response, {
      status: allErrors.length > 0 ? 500 : 200,
    })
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

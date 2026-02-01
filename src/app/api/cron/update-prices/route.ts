import { type NextRequest, NextResponse } from 'next/server'
import {
  isValidCronRequest,
  createErrorResponse,
  formatDuration,
} from '@/lib/cron-utils'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60 // Allow up to 60 seconds for scraping + processing

export async function GET(request: NextRequest) {
  const startTime = Date.now()

  if (!isValidCronRequest(request)) {
    return NextResponse.json(
      { error: 'Unauthorized - Invalid or missing CRON_SECRET' },
      { status: 401 }
    )
  }

  try {
    // Step 1: Update team pricing
    console.log('[CRON] Updating team pricing...')
    const { updateTeamPricingCron } = await import(
      '@/lib/services/team-pricing'
    )
    const pricingResult = await updateTeamPricingCron()

    console.log(
      `[CRON] Pricing updated: ${pricingResult.updated} teams processed`
    )

    if (!pricingResult.success || pricingResult.errors.length > 0) {
      console.error('[CRON] Pricing errors:', pricingResult.errors)
    }

    // Step 2: Lock teams with upcoming or in-progress games
    console.log('[CRON] Locking teams with upcoming games...')
    const { lockUpcomingTeams } = await import('@/lib/services/team-lock')
    const lockResult = await lockUpcomingTeams()

    console.log(`[CRON] Team locks: ${lockResult.teamsLocked} teams locked`)

    if (lockResult.errors.length > 0) {
      console.error('[CRON] Lock errors:', lockResult.errors)
    }

    const allErrors = [...pricingResult.errors, ...lockResult.errors]

    const response = {
      success: pricingResult.success && lockResult.errors.length === 0,
      message: `Updated ${pricingResult.updated} teams, locked ${lockResult.teamsLocked} teams`,
      pricing: {
        updated: pricingResult.updated,
        errors:
          pricingResult.errors.length > 0 ? pricingResult.errors : undefined,
      },
      teamLocks: {
        locked: lockResult.teamsLocked,
        errors: lockResult.errors.length > 0 ? lockResult.errors : undefined,
      },
      errors: allErrors.length > 0 ? allErrors : undefined,
      duration: formatDuration(startTime),
      timestamp: new Date().toISOString(),
    }

    return NextResponse.json(response)
  } catch (error) {
    return createErrorResponse(error, startTime)
  }
}

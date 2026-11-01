import { type NextRequest, NextResponse } from 'next/server'
import {
  isValidCronRequest,
  createErrorResponse,
  formatDuration,
} from '@/lib/cron-utils'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
// Pricing finishes in seconds now that each sport is read in bulk; the headroom
// keeps a slow odds API or database from cutting a run short mid-sport.
export const maxDuration = 300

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
    const { updateTeamPricingCron } =
      await import('@/lib/services/team-pricing')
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

    // Step 3: Remember each sport's outcome and email the owner when one
    // keeps failing or its market stays closed.
    const failedSports = pricingResult.sports
      .filter((s) => s.status === 'failed')
      .map((s) => s.sport)
    const marketClosed = pricingResult.sports
      .filter((s) => s.status === 'market_closed')
      .map((s) => s.sport)
    if (marketClosed.length > 0) {
      console.warn('[CRON] Futures market closed, prices kept:', marketClosed)
    }
    const { recordPricingHealth } =
      await import('@/lib/services/pricing-health')
    const health = await recordPricingHealth(pricingResult.sports)
    if (health.errors.length > 0) {
      console.error('[CRON] Pricing health errors:', health.errors)
    }
    if (health.closed.length > 0) {
      console.warn('[CRON] Trading closed (market gone):', health.closed)
    }

    const allErrors = [
      ...pricingResult.errors,
      ...lockResult.errors,
      ...health.errors,
    ]

    // A sport that could not be priced, or alerting that could not run, fails
    // the request so it shows as a failed cron run, not a quiet 200. A closed
    // market keeps its prices and is reported (and alerted on) without
    // failing the run.
    const failed = !pricingResult.success || health.errors.length > 0

    const response = {
      success: !failed && lockResult.errors.length === 0,
      message: `Updated ${pricingResult.updated} teams, locked ${lockResult.teamsLocked} teams`,
      pricing: {
        updated: pricingResult.updated,
        failedSports: failedSports.length > 0 ? failedSports : undefined,
        marketClosed: marketClosed.length > 0 ? marketClosed : undefined,
        errors:
          pricingResult.errors.length > 0 ? pricingResult.errors : undefined,
      },
      alerts: {
        sent: health.alerted.length > 0 ? health.alerted : undefined,
        recovered: health.recovered.length > 0 ? health.recovered : undefined,
        tradingClosed: health.closed.length > 0 ? health.closed : undefined,
      },
      teamLocks: {
        locked: lockResult.teamsLocked,
        errors: lockResult.errors.length > 0 ? lockResult.errors : undefined,
      },
      errors: allErrors.length > 0 ? allErrors : undefined,
      duration: formatDuration(startTime),
      timestamp: new Date().toISOString(),
    }

    return NextResponse.json(response, { status: failed ? 500 : 200 })
  } catch (error) {
    return createErrorResponse(error, startTime)
  }
}

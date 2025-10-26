import { type NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60 // Allow up to 60 seconds for scraping + processing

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
    const { lockUpcomingTeams } = await import('@/lib/db/team-lock')
    const lockResult = await lockUpcomingTeams()

    console.log(`[CRON] Team locks: ${lockResult.teamsLocked} teams locked`)

    if (lockResult.errors.length > 0) {
      console.error('[CRON] Lock errors:', lockResult.errors)
    }

    const duration = Date.now() - startTime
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

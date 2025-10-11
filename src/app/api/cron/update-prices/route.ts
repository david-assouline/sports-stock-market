import { NextRequest, NextResponse } from 'next/server'
import { updateTeamPricingCron } from '@/lib/services/team-pricing'

// Use Node.js runtime for database operations
export const runtime = 'nodejs'

// Disable caching to ensure cron jobs always execute fresh
export const dynamic = 'force-dynamic'

// Maximum execution duration for this function (in seconds)
// Vercel Fluid Compute limits: Hobby=300s, Pro/Enterprise=800s max
// See: https://vercel.com/docs/functions/configuring-functions/duration
export const maxDuration = 60

function isValidRequest(request: NextRequest): boolean {
  const authHeader = request.headers.get('authorization')

  if (!authHeader) {
    console.error('[CRON] No authorization header found')
    return false
  }

  const [scheme, token] = authHeader.split(' ')

  if (scheme !== 'Bearer') {
    console.error('[CRON] Invalid authorization scheme:', scheme)
    return false
  }

  if (token !== process.env.CRON_SECRET) {
    console.error('[CRON] Invalid token')
    return false
  }

  return true
}

export async function GET(request: NextRequest) {
  const startTime = Date.now()
  console.log('[CRON] Function started at:', new Date().toISOString())
  console.log('[CRON] Environment check:', {
    hasMongoUri: !!process.env.MONGODB_URI,
    hasOddsApiKey: !!process.env.ODDS_API_KEY,
    hasCronSecret: !!process.env.CRON_SECRET,
    cronSecretLength: process.env.CRON_SECRET?.length || 0,
  })

  // Verify the request is from Vercel Cron
  if (!isValidRequest(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    console.log('[CRON] Starting team pricing update...')

    const result = await updateTeamPricingCron()

    const duration = Date.now() - startTime
    console.log(`[CRON] Update completed in ${duration}ms`)
    console.log('[CRON] Result:', {
      success: result.success,
      updated: result.updated,
      errorCount: result.errors.length,
    })

    if (!result.success) {
      console.error('[CRON] Errors during update:', result.errors)
    }

    const response = {
      success: result.success,
      message: `Updated ${result.updated} teams`,
      updated: result.updated,
      errors: result.errors.length > 0 ? result.errors : undefined,
      duration: `${duration}ms`,
      timestamp: new Date().toISOString(),
    }

    console.log('[CRON] Sending response:', response)
    return NextResponse.json(response)
  } catch (error) {
    const duration = Date.now() - startTime
    console.error('[CRON] Fatal error after', duration, 'ms:', error)
    console.error(
      '[CRON] Error stack:',
      error instanceof Error ? error.stack : 'No stack trace'
    )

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

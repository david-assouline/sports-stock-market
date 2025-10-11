import { type NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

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
  console.log('[CRON] Function started at:', new Date().toISOString())
  console.log('[CRON] Environment check:', {
    hasCronSecret: !!process.env.CRON_SECRET,
    nodeEnv: process.env.NODE_ENV,
  })

  if (!isValidCronRequest(request)) {
    return NextResponse.json(
      { error: 'Unauthorized - Invalid or missing CRON_SECRET' },
      { status: 401 }
    )
  }

  try {
    console.log('[CRON] Starting team pricing update...')

    const { updateTeamPricingCron } = await import(
      '@/lib/services/team-pricing'
    )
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

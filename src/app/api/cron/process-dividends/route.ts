import { type NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60 // Allow up to 60 seconds for processing dividends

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
    console.log('[CRON] Starting dividend processing...')

    const { processAllPendingDividends } = await import('@/lib/db/dividend')
    const result = await processAllPendingDividends()

    const duration = Date.now() - startTime
    console.log(
      `[CRON] Completed: ${result.processed} games processed in ${duration}ms`
    )

    if (result.errors && result.errors > 0) {
      console.error(`[CRON] ${result.errors} games failed to process`)
      result.results
        .filter((r) => !r.success)
        .forEach((r) => {
          console.error(`[CRON] Game ${r.gameId} error: ${r.error}`)
        })
    }

    const response = {
      success: result.success,
      message: `Processed ${result.processed} games`,
      processed: result.processed,
      errors: result.errors,
      details: result.results.map((r) => ({
        gameId: r.gameId,
        success: r.success,
        recipients: r.recipients,
        totalPaid: r.totalPaid,
        reason: r.reason,
        error: r.error,
      })),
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

import { type NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60 // Allow up to 60 seconds for processing all users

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
    const { snapshotAllUsers } = await import(
      '@/lib/services/portfolio-snapshot'
    )
    const result = await snapshotAllUsers(100) // Process 100 users per batch

    const duration = Date.now() - startTime
    console.log(
      `[CRON] Portfolio snapshots completed: ${result.snapshotsCreated} created, ${result.skipped} skipped, ${result.errors.length} errors in ${duration}ms`
    )

    if (result.errors.length > 0) {
      console.error('[CRON] Snapshot errors:', result.errors)
    }

    const response = {
      success: result.success,
      message: `Created ${result.snapshotsCreated} snapshots for ${result.totalUsers} users${result.rankedUsers ? `, ranked ${result.rankedUsers} users` : ''}`,
      totalUsers: result.totalUsers,
      snapshotsCreated: result.snapshotsCreated,
      skipped: result.skipped,
      rankedUsers: result.rankedUsers,
      rankingDuration: result.rankingDuration
        ? `${result.rankingDuration}ms`
        : undefined,
      errors: result.errors.length > 0 ? result.errors : undefined,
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

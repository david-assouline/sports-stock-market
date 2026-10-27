import { type NextRequest, NextResponse } from 'next/server'
import { isValidCronRequest, createErrorResponse } from '@/lib/cron-utils'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** Every 15 minutes: lock teams around their games, unlock once repriced. */
export async function GET(request: NextRequest) {
  const startTime = Date.now()
  if (!isValidCronRequest(request)) {
    return NextResponse.json(
      { error: 'Unauthorized - Invalid or missing CRON_SECRET' },
      { status: 401 }
    )
  }
  try {
    const { lockUpcomingTeams } = await import('@/lib/services/team-lock')
    const result = await lockUpcomingTeams()
    if (result.errors.length)
      console.error('[CRON] Lock errors:', result.errors)
    return NextResponse.json(
      { success: result.errors.length === 0, ...result },
      { status: result.errors.length === 0 ? 200 : 500 }
    )
  } catch (error) {
    return createErrorResponse(error, startTime)
  }
}

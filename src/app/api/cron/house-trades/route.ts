import { type NextRequest, NextResponse } from 'next/server'
import { isValidCronRequest, createErrorResponse } from '@/lib/cron-utils'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(request: NextRequest) {
  const startTime = Date.now()
  if (!isValidCronRequest(request)) {
    return NextResponse.json(
      { error: 'Unauthorized - Invalid or missing CRON_SECRET' },
      { status: 401 }
    )
  }
  try {
    const { runHouseTrades } = await import('@/lib/services/house-trading')
    const result = await runHouseTrades()
    console.log(
      `[CRON] House trades: ${result.completed}/${result.attempted}${result.skipped ? ` (skipped: ${result.skipped})` : ''}`
    )
    if (result.errors.length)
      console.error('[CRON] House trade errors:', result.errors)
    return NextResponse.json({ success: true, ...result })
  } catch (error) {
    return createErrorResponse(error, startTime)
  }
}

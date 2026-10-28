import { timingSafeEqual } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { getAppAnalytics } from '@/lib/services/app-analytics-report'
import { sendDailyAppDigest } from '@/lib/services/daily-app-digest'
import { digestWindow } from '@/lib/services/daily-app-digest-format'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 120

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET
  const authorization = request.headers.get('authorization') ?? ''
  const expected = secret ? `Bearer ${secret}` : ''
  if (
    !secret ||
    Buffer.byteLength(authorization) !== Buffer.byteLength(expected) ||
    !timingSafeEqual(Buffer.from(authorization), Buffer.from(expected))
  )
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production')
    return NextResponse.json({
      status: 'skipped',
      reason: 'Production cron only',
    })
  const now = new Date()
  // Checks the GA4 connection for yesterday's numbers; sends nothing.
  if (request.nextUrl.searchParams.get('check') === 'analytics')
    return NextResponse.json(await getAppAnalytics(digestWindow(now).day))
  // Authenticated manual invocation can deliver immediately; ordinary cron waits until 11:00 Toronto.
  if (
    !digestWindow(now).due &&
    request.nextUrl.searchParams.get('send_now') !== '1'
  )
    return NextResponse.json({
      status: 'skipped',
      reason: 'Outside Toronto morning delivery window',
    })
  try {
    return NextResponse.json(await sendDailyAppDigest(now))
  } catch {
    console.error(
      '[DAILY_APP_DIGEST] Report or email delivery failed; inspect the private delivery record.'
    )
    return NextResponse.json(
      { error: 'Daily summary delivery failed' },
      { status: 500 }
    )
  }
}

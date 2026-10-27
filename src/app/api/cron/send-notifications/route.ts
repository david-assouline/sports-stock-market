import { timingSafeEqual } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { runPushNotifications } from '@/lib/services/push-notifications'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 120

const isOn = (value: string | null | undefined) =>
  value === '1' || value === 'true'

/**
 * Hourly: at most one push per player per local day, outside 22:00–08:00
 * local. `?dry_run=1` (or PUSH_NOTIFICATIONS_DRY_RUN=1) returns who would get
 * what without writing or sending; add `&all_players=1` to evaluate every
 * player as if they had a device registered.
 */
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

  const params = request.nextUrl.searchParams
  const dryRun =
    isOn(params.get('dry_run')) || isOn(process.env.PUSH_NOTIFICATIONS_DRY_RUN)
  if (
    !dryRun &&
    process.env.VERCEL_ENV &&
    process.env.VERCEL_ENV !== 'production'
  )
    return NextResponse.json({
      status: 'skipped',
      reason: 'Production cron only',
    })

  try {
    return NextResponse.json(
      await runPushNotifications({
        dryRun,
        allPlayers: dryRun && isOn(params.get('all_players')),
      })
    )
  } catch (error) {
    console.error(
      '[SEND_NOTIFICATIONS] Run failed:',
      error instanceof Error ? error.message : 'Unknown error'
    )
    return NextResponse.json(
      { error: 'Push notification run failed' },
      { status: 500 }
    )
  }
}

import { timingSafeEqual } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { runPriceAlerts } from '@/lib/services/price-alerts'
import { runPushNotifications } from '@/lib/services/push-notifications'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 120

const isOn = (value: string | null | undefined) =>
  value === '1' || value === 'true'

/**
 * Hourly: at most one push per player per local day, outside 22:00–08:00
 * local, then a second pass for watchlist price alerts (their own cap of 3 a
 * day; see price-alert-plan.ts). `?dry_run=1` (or PUSH_NOTIFICATIONS_DRY_RUN=1) returns who would get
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
    const summary = await runPushNotifications({
      dryRun,
      allPlayers: dryRun && isOn(params.get('all_players')),
    })
    // A lost device is routine; any other receipt error means pushes aren't
    // reaching players (on 2026-10-30 every Android push failed with an FCM
    // permission error that nothing surfaced).
    const broken = Object.entries(summary.receiptErrors).filter(
      ([code]) => code !== 'DeviceNotRegistered'
    )
    if (broken.length > 0)
      console.error('[SEND_NOTIFICATIONS] Push delivery errors:', broken)
    // Separate so a price alert failure never hides the main run's result.
    let priceAlerts: Awaited<ReturnType<typeof runPriceAlerts>> | null = null
    try {
      priceAlerts = await runPriceAlerts({ dryRun })
    } catch (error) {
      console.error(
        '[SEND_NOTIFICATIONS] Price alerts failed:',
        error instanceof Error ? error.message : 'Unknown error'
      )
    }
    return NextResponse.json({ ...summary, priceAlerts })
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

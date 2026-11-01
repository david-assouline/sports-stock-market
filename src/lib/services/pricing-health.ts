/**
 * PRICING HEALTH
 *
 * Remembers, per sport, whether the update-prices cron priced it, and emails
 * the owner when a sport keeps failing. Baseball froze for a week in October
 * 2026 while every run logged an error nobody read.
 *
 * Alerting rules, to stay quiet about one-off blips without going silent:
 * - a sport alerts once it has failed (or its market has been closed) on
 *   ALERT_AFTER_RUNS consecutive runs
 * - while it stays unhealthy it alerts again at most every REALERT_AFTER_MS
 * - the first healthy run after an alert sends one "updating again" note
 * - a streak whose last run is older than STREAK_EXPIRES_MS (the sport was
 *   switched off) starts over, so switching a sport back on doesn't alert on
 *   its first run
 *
 * A market closed for CLOSE_TRADING_AFTER_RUNS runs in a row also closes the
 * sport's trading (sport_settings.trading_closed_at). Books pull the futures
 * market once the championship is decided, and prices then freeze, so a buy
 * or sell would trade against a known result. It stays closed until the
 * season payout completes or the owner reopens it in /admin.
 */

import { createClient } from '@supabase/supabase-js'
import {
  sendPricingAlertEmail,
  type PricingAlertSport,
} from '@/lib/email/resend'
import type {
  SportPricingResult,
  SportPricingStatus,
} from '@/lib/services/team-pricing'

export const ALERT_AFTER_RUNS = 2
export const REALERT_AFTER_MS = 24 * 60 * 60 * 1000
// Runs are 4-hourly; a day without one means the sport was off.
export const STREAK_EXPIRES_MS = 24 * 60 * 60 * 1000
export const CLOSE_TRADING_AFTER_RUNS = 2

export interface PricingHealthRow {
  sport: string
  status: SportPricingStatus
  consecutive_failures: number
  first_failed_at: string | null
  last_detail: string | null
  last_alerted_at: string | null
  /** Set by the database on every write; absent on rows this run builds. */
  updated_at?: string
}

export interface PricingHealthPlan {
  rows: PricingHealthRow[]
  alerts: PricingAlertSport[]
  recovered: string[]
  /** Sports whose trading should close: the market has been gone too long. */
  closeTrading: string[]
}

export function planPricingHealth(
  previous: PricingHealthRow[],
  results: SportPricingResult[],
  now: Date
): PricingHealthPlan {
  const bySport = new Map(previous.map((row) => [row.sport, row]))
  const plan: PricingHealthPlan = {
    rows: [],
    alerts: [],
    recovered: [],
    closeTrading: [],
  }
  const nowIso = now.toISOString()

  for (const result of results) {
    const prev = bySport.get(result.sport)

    if (result.status === 'ok') {
      if (prev?.last_alerted_at) plan.recovered.push(result.sport)
      plan.rows.push({
        sport: result.sport,
        status: 'ok',
        consecutive_failures: 0,
        first_failed_at: null,
        last_detail: null,
        last_alerted_at: null,
      })
      continue
    }

    const expired =
      !!prev?.updated_at &&
      now.getTime() - Date.parse(prev.updated_at) > STREAK_EXPIRES_MS
    const continuing = !!prev && prev.status !== 'ok' && !expired
    const runs = continuing ? prev.consecutive_failures + 1 : 1
    const since = (continuing && prev.first_failed_at) || nowIso
    const lastAlertedAt = continuing ? prev.last_alerted_at : null
    const due =
      runs >= ALERT_AFTER_RUNS &&
      (!lastAlertedAt ||
        now.getTime() - new Date(lastAlertedAt).getTime() >= REALERT_AFTER_MS)

    const closing =
      result.status === 'market_closed' && runs >= CLOSE_TRADING_AFTER_RUNS
    if (closing) plan.closeTrading.push(result.sport)

    if (due)
      plan.alerts.push({
        sport: result.sport,
        status: result.status,
        consecutiveRuns: runs,
        since,
        detail: closing
          ? `${result.detail ?? ''} Trading in this sport is closed until the season payout completes, or until you reopen it in /admin.`.trim()
          : result.detail,
      })
    plan.rows.push({
      sport: result.sport,
      status: result.status,
      consecutive_failures: runs,
      first_failed_at: since,
      last_detail: result.detail,
      last_alerted_at: due ? nowIso : lastAlertedAt,
    })
  }

  return plan
}

/**
 * Persist this run's per-sport status and send any alert that is due. Never
 * throws: problems come back in `errors` so the cron can report them.
 */
export async function recordPricingHealth(
  results: SportPricingResult[],
  now = new Date()
): Promise<{
  alerted: string[]
  recovered: string[]
  closed: string[]
  errors: string[]
}> {
  const outcome = {
    alerted: [] as string[],
    recovered: [] as string[],
    closed: [] as string[],
    errors: [] as string[],
  }
  if (results.length === 0) return outcome

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) {
    outcome.errors.push('Pricing health not recorded: service role not set')
    return outcome
  }

  try {
    const supabase = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })

    const { data, error: readError } = await supabase
      .from('pricing_sport_health')
      .select(
        'sport, status, consecutive_failures, first_failed_at, last_detail, last_alerted_at, updated_at'
      )
      .in(
        'sport',
        results.map((r) => r.sport)
      )
    if (readError) throw new Error(`read failed: ${readError.message}`)
    const previous = (data ?? []) as PricingHealthRow[]

    const plan = planPricingHealth(previous, results, now)

    // Only a sport that is still open is closed, so the time and reason of an
    // earlier close (automatic or from /admin) are kept.
    if (plan.closeTrading.length > 0) {
      const { data: closed, error: closeError } = await supabase
        .from('sport_settings')
        .update({
          trading_closed_at: now.toISOString(),
          trading_closed_reason: `No book has listed the championship market for ${CLOSE_TRADING_AFTER_RUNS} runs in a row.`,
        })
        .in('sport', plan.closeTrading)
        .is('trading_closed_at', null)
        .select('sport')
      if (closeError)
        outcome.errors.push(`Trading not closed: ${closeError.message}`)
      else
        outcome.closed = (closed ?? []).map((r: { sport: string }) => r.sport)
    }

    if (plan.alerts.length > 0 || plan.recovered.length > 0) {
      const sent = await sendPricingAlertEmail({
        alerts: plan.alerts,
        recovered: plan.recovered,
      })
      if (sent.success) {
        outcome.alerted = plan.alerts.map((a) => a.sport)
        outcome.recovered = plan.recovered
      } else {
        outcome.errors.push(
          `Pricing alert not sent: ${sent.error ?? 'unknown'}`
        )
        // Leave the alert due so the next run tries again.
        const prevAlert = new Map(
          previous.map((row) => [row.sport, row.last_alerted_at])
        )
        for (const alert of plan.alerts) {
          const row = plan.rows.find((r) => r.sport === alert.sport)
          if (row) row.last_alerted_at = prevAlert.get(alert.sport) ?? null
        }
      }
    }

    const { error: writeError } = await supabase
      .from('pricing_sport_health')
      .upsert(plan.rows, { onConflict: 'sport' })
    if (writeError) throw new Error(`write failed: ${writeError.message}`)
  } catch (err) {
    outcome.errors.push(
      `Pricing health ${err instanceof Error ? err.message : 'failed'}`
    )
  }

  return outcome
}

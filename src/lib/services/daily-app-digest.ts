import { randomUUID } from 'node:crypto'
import { Resend } from 'resend'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { getAppAnalytics } from './app-analytics-report'
import { getOddsApiQuota } from './odds-api-quota'
import { getPricingIssues } from './pricing-watchdog'
import {
  DIGEST_RECIPIENT,
  digestMetricsSchema,
  digestWindow,
  renderDailyDigest,
  type PricingCheck,
} from './daily-app-digest-format'

const payloadSchema = z.object({
  subject: z.string(),
  html: z.string(),
  text: z.string(),
  analyticsAvailable: z.boolean(),
})

export async function sendDailyAppDigest(now = new Date()) {
  const db = createAdminClient()
  if (!db || !process.env.RESEND_API_KEY)
    throw new Error('Daily email server configuration is missing.')
  const window = digestWindow(now)
  let savedPayload: unknown = null
  const attempt = randomUUID()
  const lease = new Date(now.getTime() + 5 * 60 * 1000).toISOString()
  const { error: insertError } = await db
    .from('daily_app_digest_deliveries')
    .insert({
      report_day: window.day,
      attempt_id: attempt,
      status: 'PENDING',
      lease_expires_at: lease,
    })
  if (insertError) {
    if (insertError.code !== '23505')
      throw new Error('Could not reserve daily email delivery.')
    const { data: existing, error } = await db
      .from('daily_app_digest_deliveries')
      .select('*')
      .eq('report_day', window.day)
      .single()
    if (error || !existing)
      throw new Error('Could not inspect daily email delivery.')
    if (existing.status === 'SENT')
      return { status: 'already_sent', day: window.day }
    if (
      existing.status === 'PENDING' &&
      Date.parse(existing.lease_expires_at) > now.getTime()
    )
      return { status: 'in_progress', day: window.day }
    const { data: claimed, error: claimError } = await db
      .from('daily_app_digest_deliveries')
      .update({
        status: 'PENDING',
        attempt_id: attempt,
        lease_expires_at: lease,
        error: null,
      })
      .eq('report_day', window.day)
      .eq('attempt_id', existing.attempt_id)
      .eq('status', existing.status)
      .select('report_day')
    if (claimError) throw new Error('Could not reclaim daily email delivery.')
    if (!claimed?.length) return { status: 'in_progress', day: window.day }
    savedPayload = existing.payload
  }
  try {
    let payload = savedPayload ? payloadSchema.parse(savedPayload) : null
    if (!payload) {
      const [current, previous, analytics, pricing] = await Promise.all([
        db.rpc('get_daily_app_digest', {
          p_start: window.start,
          p_end: window.end,
        }),
        db.rpc('get_daily_app_digest', {
          p_start: window.previousStart,
          p_end: window.start,
        }),
        getAppAnalytics(window.day),
        // A broken pricing check is reported in the email, never blocks it.
        Promise.all([getPricingIssues(now), getOddsApiQuota(now)]).then(
          ([issues, odds]): PricingCheck => ({
            available: true,
            issues: [
              ...issues,
              ...odds.issues.map((issue) => ({
                sport: issue.key,
                kind: 'odds_credits' as const,
                detail: issue.detail,
              })),
            ],
            oddsCredits: odds.quotas.map(({ name, active, remaining }) => ({
              name,
              active,
              remaining,
            })),
          }),
          (error: unknown): PricingCheck => ({
            available: false,
            reason: error instanceof Error ? error.message : 'unknown error',
          })
        ),
      ])
      if (current.error || previous.error)
        throw new Error('Could not read app activity; no summary was sent.')
      payload = {
        ...renderDailyDigest(
          window.day,
          digestMetricsSchema.parse(current.data),
          digestMetricsSchema.parse(previous.data),
          analytics,
          pricing
        ),
        analyticsAvailable: analytics.available,
      }
      const { data: stored, error: storeError } = await db
        .from('daily_app_digest_deliveries')
        .update({ payload })
        .eq('report_day', window.day)
        .eq('attempt_id', attempt)
        .eq('status', 'PENDING')
        .select('report_day')
      if (storeError || !stored?.length)
        throw new Error('Could not save the report before sending.')
    }
    const { subject, html, text, analyticsAvailable } = payload
    // Resend deduplicates uncertain network retries; the durable row protects beyond its 24h key lifetime.
    const { data, error } = await new Resend(
      process.env.RESEND_API_KEY
    ).emails.send(
      {
        from: 'Sporty Stocks <notifications@sportystocks.com>',
        to: [DIGEST_RECIPIENT],
        subject,
        html,
        text,
      },
      { idempotencyKey: `sporty-daily-app-digest/${window.day}` }
    )
    if (error || !data?.id)
      throw new Error('Email provider did not confirm daily summary delivery.')
    const { data: marked, error: markError } = await db
      .from('daily_app_digest_deliveries')
      .update({ status: 'SENT', email_id: data.id, error: null })
      .eq('report_day', window.day)
      .eq('attempt_id', attempt)
      .select('report_day')
    if (markError || !marked?.length)
      throw new Error(
        'Email accepted but delivery status could not be saved; retry uses the same idempotency key.'
      )
    return {
      status: 'sent',
      day: window.day,
      emailId: data.id,
      analyticsAvailable,
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Daily summary failed.'
    await db
      .from('daily_app_digest_deliveries')
      .update({ status: 'FAILED', error: message.slice(0, 250) })
      .eq('report_day', window.day)
      .eq('attempt_id', attempt)
    throw error
  }
}

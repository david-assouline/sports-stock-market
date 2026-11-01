/**
 * PRICE ALERT RUN
 *
 * The second pass of the hourly send-notifications cron:
 *   1. Load players whose watched teams reached an alert price or moved 10%+
 *      (get_price_alert_candidates).
 *   2. Ask the planner which push, if any, each player gets now.
 *   3. Claim a push_log row (kind price_alert, outside the daily cap), mark the
 *      watches it covers so each alert fires once, and send through Expo.
 * Receipts for these rows are checked by the main push run.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import {
  isDeviceNotRegistered,
  sendExpoPush,
  type ExpoDeps,
  type ExpoMessage,
} from './expo-push'
import {
  planPriceAlert,
  priceAlertCandidateSchema,
  type PriceAlertDecision,
  type PriceAlertSkip,
} from './price-alert-plan'
import { supabasePushStore, type PushStore } from './push-notifications'

export interface PriceAlertStore extends Pick<
  PushStore,
  'claim' | 'recordResult' | 'deleteTokens'
> {
  fetchCandidates(now: Date): Promise<unknown>
  markAlerted(
    userId: string,
    reachedTeamIds: string[],
    movedTeamIds: string[],
    localDay: string
  ): Promise<void>
}

export function supabasePriceAlertStore(db: SupabaseClient): PriceAlertStore {
  const push = supabasePushStore(db)
  return {
    claim: push.claim,
    recordResult: push.recordResult,
    deleteTokens: push.deleteTokens,
    async fetchCandidates(now) {
      const { data, error } = await db.rpc('get_price_alert_candidates', {
        p_now: now.toISOString(),
      })
      if (error)
        throw new Error(`Could not load price alerts: ${error.message}`)
      return data
    },
    async markAlerted(userId, reachedTeamIds, movedTeamIds, localDay) {
      if (reachedTeamIds.length) {
        const { error } = await db
          .from('watched_teams')
          .update({
            target_price: null,
            target_above: null,
            target_set_at: null,
          })
          .eq('user_id', userId)
          .in('team_id', reachedTeamIds)
        if (error)
          throw new Error(`Could not clear price alerts: ${error.message}`)
      }
      if (movedTeamIds.length) {
        const { error } = await db
          .from('watched_teams')
          .update({ move_alert_day: localDay })
          .eq('user_id', userId)
          .in('team_id', movedTeamIds)
        if (error)
          throw new Error(`Could not record move alerts: ${error.message}`)
      }
    },
  }
}

function defaultStore() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key)
    throw new Error('Supabase service configuration is missing.')
  return supabasePriceAlertStore(
    createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  )
}

export interface PriceAlertRunSummary {
  evaluated: number
  planned: number
  sent: number
  failed: number
  skipped: Partial<Record<PriceAlertSkip | 'already_claimed', number>>
  invalidCandidates: number
  pushes?: Array<{ userId: string; body: string; localTime: string }>
}

export async function runPriceAlerts(
  options: {
    now?: Date
    dryRun?: boolean
    store?: PriceAlertStore
    expo?: ExpoDeps
  } = {}
): Promise<PriceAlertRunSummary> {
  const now = options.now ?? new Date()
  const dryRun = options.dryRun ?? false
  const store = options.store ?? defaultStore()
  const expo: ExpoDeps = {
    accessToken: process.env.EXPO_ACCESS_TOKEN || undefined,
    ...options.expo,
  }
  const summary: PriceAlertRunSummary = {
    evaluated: 0,
    planned: 0,
    sent: 0,
    failed: 0,
    skipped: {},
    invalidCandidates: 0,
    ...(dryRun ? { pushes: [] } : {}),
  }
  const skip = (reason: PriceAlertSkip | 'already_claimed') => {
    summary.skipped[reason] = (summary.skipped[reason] ?? 0) + 1
  }

  const raw = z.array(z.unknown()).parse(await store.fetchCandidates(now))
  const decisions: Array<{ decision: PriceAlertDecision; tokens: string[] }> =
    []
  for (const row of raw) {
    const parsed = priceAlertCandidateSchema.safeParse(row)
    if (!parsed.success) {
      summary.invalidCandidates++
      continue
    }
    summary.evaluated++
    const plan = planPriceAlert(parsed.data, now)
    if (plan.skip) {
      skip(plan.skip)
      continue
    }
    decisions.push({
      decision: plan.send,
      tokens: parsed.data.tokens.map((t) => t.token),
    })
  }
  summary.planned = decisions.length

  if (dryRun) {
    summary.pushes = decisions.map(({ decision }) => ({
      userId: decision.userId,
      body: decision.body,
      localTime: `${decision.localDay} ${String(decision.localHour).padStart(2, '0')}:00`,
    }))
    return summary
  }

  const goneTokens = new Set<string>()
  for (const { decision, tokens } of decisions) {
    if (!tokens.length) continue
    const id = await store.claim({
      user_id: decision.userId,
      kind: 'price_alert',
      ref: decision.ref,
      local_day: decision.localDay,
      body: decision.body,
      data: decision.data,
    })
    if (!id) {
      skip('already_claimed')
      continue
    }
    // Marked before sending, so a failed send never repeats the alert.
    await store.markAlerted(
      decision.userId,
      decision.reachedTeamIds,
      decision.movedTeamIds,
      decision.localDay
    )
    const messages: ExpoMessage[] = tokens.map((to) => ({
      to,
      body: decision.body,
      sound: 'default',
      data: { ...decision.data, pushId: id },
    }))
    const tickets = await sendExpoPush(messages, expo)
    for (const t of tickets)
      if (isDeviceNotRegistered(t)) goneTokens.add(t.token)
    const ok = tickets.some((t) => t.status === 'ok')
    if (ok) summary.sent++
    else summary.failed++
    await store.recordResult(id, {
      status: ok ? 'sent' : 'failed',
      tickets,
      ticket_status: tickets.every((t) => t.status === 'ok')
        ? 'ok'
        : ok
          ? 'partial'
          : 'error',
      error: ok
        ? null
        : [...new Set(tickets.map((t) => t.error ?? 'Error'))].join(', '),
    })
  }
  await store.deleteTokens([...goneTokens])
  return summary
}

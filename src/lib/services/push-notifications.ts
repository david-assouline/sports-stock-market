/**
 * PUSH NOTIFICATION RUN
 *
 * One pass of the send-notifications cron:
 *   1. Page through get_push_candidates() (players with a device token).
 *   2. Ask the planner which push, if any, each player gets right now.
 *   3. Claim a push_log row per player (UNIQUE(user_id, local_day) makes the
 *      daily cap hold even if two runs overlap), send through Expo, record
 *      tickets, and delete tokens Expo reports as DeviceNotRegistered.
 *   4. Check receipts for pushes sent 15 minutes to 24 hours ago.
 *
 * Dry run evaluates everything and returns who would get what, with no
 * writes and no calls to Expo. `allPlayers` (dry run only) evaluates every
 * non-house player as if they had a device token.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import {
  getExpoReceipts,
  isDeviceNotRegistered,
  sendExpoPush,
  type ExpoDeps,
  type ExpoMessage,
  type PushTicket,
} from './expo-push'
import {
  planPush,
  pushCandidateSchema,
  type PushCandidate,
  type PushDecision,
  type SkipReason,
} from './push-notification-plan'

export const CANDIDATE_PAGE_SIZE = 200
const RECEIPT_MIN_AGE_MS = 15 * 60 * 1000
const RECEIPT_MAX_AGE_MS = 24 * 60 * 60 * 1000
const RECEIPT_ROWS_PER_RUN = 500

export interface PushLogInsert {
  user_id: string
  kind: PushDecision['kind']
  ref: string
  local_day: string
  body: string
  data: PushDecision['data']
}

export interface PushLogResult {
  status: 'sent' | 'failed'
  tickets: PushTicket[]
  ticket_status: 'ok' | 'partial' | 'error'
  error: string | null
}

export interface AwaitingReceipt {
  id: string
  tickets: PushTicket[]
}

/** The database operations a run needs; Supabase in production, in-memory in tests. */
export interface PushStore {
  fetchCandidates(args: {
    now: Date
    after: string | null
    limit: number
    allPlayers: boolean
  }): Promise<unknown>
  /** Returns the new row id, or null if this player already has today's row. */
  claim(row: PushLogInsert): Promise<string | null>
  recordResult(id: string, result: PushLogResult): Promise<void>
  deleteTokens(tokens: string[]): Promise<void>
  awaitingReceipts(
    sentAfter: Date,
    sentBefore: Date,
    limit: number
  ): Promise<AwaitingReceipt[]>
  recordReceipts(
    id: string,
    receiptStatus: 'ok' | 'partial' | 'error' | null,
    checkedAt: Date,
    /** Expo receipt error codes, e.g. "DeveloperError". Kept off the row when none. */
    receiptErrors?: string[]
  ): Promise<void>
}

export interface PushRunOptions {
  now?: Date
  dryRun?: boolean
  allPlayers?: boolean
  store?: PushStore
  expo?: ExpoDeps
}

export interface PlannedPush {
  userId: string
  kind: PushDecision['kind']
  body: string
  localTime: string
  timezone: string
  devices: number
}

export interface PushRunSummary {
  status: 'ok'
  dryRun: boolean
  evaluated: number
  planned: number
  sent: number
  failed: number
  skipped: Partial<Record<SkipReason | 'no_device', number>>
  byKind: Partial<Record<PushDecision['kind'], number>>
  tokensRemoved: number
  receiptsChecked: number
  /** Failed receipts by Expo error code. Anything but DeviceNotRegistered
   * means delivery is broken (e.g. DeveloperError: FCM credentials). */
  receiptErrors: Partial<Record<string, number>>
  invalidCandidates: number
  pushes?: PlannedPush[]
}

const awaitingSchema = z.object({
  id: z.string(),
  tickets: z.array(
    z.object({
      token: z.string(),
      status: z.enum(['ok', 'error']),
      id: z.string().optional(),
      error: z.string().optional(),
    })
  ),
})

export function supabasePushStore(db: SupabaseClient): PushStore {
  return {
    async fetchCandidates({ now, after, limit, allPlayers }) {
      const { data, error } = await db.rpc('get_push_candidates', {
        p_now: now.toISOString(),
        p_after: after,
        p_limit: limit,
        p_all_players: allPlayers,
      })
      if (error)
        throw new Error(`Could not load push candidates: ${error.message}`)
      return data
    },
    async claim(row) {
      const { data, error } = await db
        .from('push_log')
        .insert(row)
        .select('id')
        .single()
      if (error) {
        if (error.code === '23505') return null
        throw new Error(`Could not record push: ${error.message}`)
      }
      return z.object({ id: z.string() }).parse(data).id
    },
    async recordResult(id, result) {
      const { error } = await db.from('push_log').update(result).eq('id', id)
      if (error)
        throw new Error(`Could not record push result: ${error.message}`)
    },
    async deleteTokens(tokens) {
      if (!tokens.length) return
      const { error } = await db
        .from('push_tokens')
        .delete()
        .in('token', tokens)
      if (error)
        throw new Error(`Could not remove push tokens: ${error.message}`)
    },
    async awaitingReceipts(sentAfter, sentBefore, limit) {
      const { data, error } = await db
        .from('push_log')
        .select('id, tickets')
        .eq('status', 'sent')
        .is('receipts_checked_at', null)
        .gte('sent_at', sentAfter.toISOString())
        .lte('sent_at', sentBefore.toISOString())
        .order('sent_at', { ascending: true })
        .limit(limit)
      if (error)
        throw new Error(`Could not load push receipts: ${error.message}`)
      return z.array(awaitingSchema).parse(data ?? [])
    },
    async recordReceipts(id, receiptStatus, checkedAt, receiptErrors) {
      const { error } = await db
        .from('push_log')
        .update({
          receipt_status: receiptStatus,
          receipts_checked_at: checkedAt.toISOString(),
          ...(receiptErrors?.length
            ? { error: `Receipts: ${receiptErrors.join(', ')}` }
            : {}),
        })
        .eq('id', id)
      if (error)
        throw new Error(`Could not record push receipts: ${error.message}`)
    },
  }
}

function defaultStore() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key)
    throw new Error('Supabase service configuration is missing.')
  return supabasePushStore(
    createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  )
}

function rollUp(statuses: Array<'ok' | 'error'>): 'ok' | 'partial' | 'error' {
  if (statuses.every((s) => s === 'ok')) return 'ok'
  if (statuses.some((s) => s === 'ok')) return 'partial'
  return 'error'
}

async function* candidatePages(
  store: PushStore,
  now: Date,
  allPlayers: boolean
): AsyncGenerator<{ valid: PushCandidate[]; invalid: number }> {
  let after: string | null = null
  for (;;) {
    const raw = z.array(z.unknown()).parse(
      await store.fetchCandidates({
        now,
        after,
        limit: CANDIDATE_PAGE_SIZE,
        allPlayers,
      })
    )
    const valid: PushCandidate[] = []
    let invalid = 0
    let last: string | null = null
    for (const row of raw) {
      const id = z.object({ user_id: z.string() }).safeParse(row)
      if (id.success) last = id.data.user_id
      const parsed = pushCandidateSchema.safeParse(row)
      if (parsed.success) valid.push(parsed.data)
      else invalid++
    }
    yield { valid, invalid }
    if (raw.length < CANDIDATE_PAGE_SIZE || !last) return
    after = last
  }
}

export async function runPushNotifications(
  options: PushRunOptions = {}
): Promise<PushRunSummary> {
  const now = options.now ?? new Date()
  const dryRun = options.dryRun ?? false
  const allPlayers = dryRun && (options.allPlayers ?? false)
  const store = options.store ?? defaultStore()
  const expo: ExpoDeps = {
    accessToken: process.env.EXPO_ACCESS_TOKEN || undefined,
    ...options.expo,
  }

  const summary: PushRunSummary = {
    status: 'ok',
    dryRun,
    evaluated: 0,
    planned: 0,
    sent: 0,
    failed: 0,
    skipped: {},
    byKind: {},
    tokensRemoved: 0,
    receiptsChecked: 0,
    receiptErrors: {},
    invalidCandidates: 0,
    ...(dryRun ? { pushes: [] } : {}),
  }
  const skip = (reason: SkipReason | 'no_device') => {
    summary.skipped[reason] = (summary.skipped[reason] ?? 0) + 1
  }

  const decisions: Array<{ decision: PushDecision; tokens: string[] }> = []
  for await (const page of candidatePages(store, now, allPlayers)) {
    summary.invalidCandidates += page.invalid
    for (const candidate of page.valid) {
      summary.evaluated++
      const tokens = candidate.tokens.map((t) => t.token)
      if (!tokens.length && !allPlayers) {
        skip('no_device')
        continue
      }
      const plan = planPush(candidate, now)
      if (plan.skip) {
        skip(plan.skip)
        continue
      }
      decisions.push({ decision: plan.send, tokens })
    }
  }

  for (const { decision } of decisions)
    summary.byKind[decision.kind] = (summary.byKind[decision.kind] ?? 0) + 1
  summary.planned = decisions.length

  if (dryRun) {
    summary.pushes = decisions.map(({ decision, tokens }) => ({
      userId: decision.userId,
      kind: decision.kind,
      body: decision.body,
      localTime: `${decision.localDay} ${String(decision.localHour).padStart(2, '0')}:00`,
      timezone: decision.timezone,
      devices: tokens.length,
    }))
    return summary
  }

  // Claim each player's push for today, then send everything in Expo batches.
  const claimed: Array<{
    id: string
    decision: PushDecision
    tokens: string[]
  }> = []
  for (const { decision, tokens } of decisions) {
    const id = await store.claim({
      user_id: decision.userId,
      kind: decision.kind,
      ref: decision.ref,
      local_day: decision.localDay,
      body: decision.body,
      data: decision.data,
    })
    if (id) claimed.push({ id, decision, tokens })
    else skip('already_sent_today')
  }

  const messages: ExpoMessage[] = []
  const owner: string[] = []
  for (const { id, decision, tokens } of claimed)
    for (const token of tokens) {
      messages.push({
        to: token,
        body: decision.body,
        sound: 'default',
        data: { ...decision.data, pushId: id },
      })
      owner.push(id)
    }
  const tickets = messages.length ? await sendExpoPush(messages, expo) : []

  const goneTokens = new Set<string>()
  const ticketsByPush = new Map<string, PushTicket[]>()
  tickets.forEach((ticket, i) => {
    const id = owner[i]
    if (!id) return
    ticketsByPush.set(id, [...(ticketsByPush.get(id) ?? []), ticket])
    if (isDeviceNotRegistered(ticket)) goneTokens.add(ticket.token)
  })

  for (const { id } of claimed) {
    const own = ticketsByPush.get(id) ?? []
    const ticketStatus = rollUp(own.map((t) => t.status))
    const ok = ticketStatus !== 'error'
    if (ok) summary.sent++
    else summary.failed++
    await store.recordResult(id, {
      status: ok ? 'sent' : 'failed',
      tickets: own,
      ticket_status: ticketStatus,
      error: ok
        ? null
        : [...new Set(own.map((t) => t.error ?? 'Error'))].join(', '),
    })
  }

  // Receipts for earlier pushes (Expo needs a few minutes to produce them).
  const awaiting = await store.awaitingReceipts(
    new Date(now.getTime() - RECEIPT_MAX_AGE_MS),
    new Date(now.getTime() - RECEIPT_MIN_AGE_MS),
    RECEIPT_ROWS_PER_RUN
  )
  const ticketIds = awaiting.flatMap((row) =>
    row.tickets.flatMap((t) => (t.id ? [t.id] : []))
  )
  const receipts = ticketIds.length
    ? await getExpoReceipts(ticketIds, expo)
    : new Map()
  for (const row of awaiting) {
    const withIds = row.tickets.filter((t) => t.id)
    const known = withIds.flatMap((t) => {
      const receipt = t.id ? receipts.get(t.id) : undefined
      return receipt ? [{ token: t.token, receipt }] : []
    })
    // Receipts not ready yet: try again next run.
    if (withIds.length && known.length < withIds.length) continue
    const codes = new Set<string>()
    for (const { token, receipt } of known) {
      if (isDeviceNotRegistered(receipt)) goneTokens.add(token)
      if (receipt.status !== 'error') continue
      const code = receipt.error ?? 'Error'
      codes.add(code)
      summary.receiptErrors[code] = (summary.receiptErrors[code] ?? 0) + 1
    }
    await store.recordReceipts(
      row.id,
      known.length ? rollUp(known.map((k) => k.receipt.status)) : null,
      now,
      [...codes]
    )
    summary.receiptsChecked++
  }

  await store.deleteTokens([...goneTokens])
  summary.tokensRemoved = goneTokens.size
  return summary
}

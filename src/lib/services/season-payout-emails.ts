/**
 * CHAMPIONSHIP PAYOUT EMAIL
 *
 * Emails every player a completed season payout settled: winners what their
 * champion shares paid, everyone else that their shares were retired.
 * Players who turned email off (users.email_notifications), house accounts,
 * accounts without an address and our own test accounts (@sportystocks.com:
 * e2e, App Review) are skipped.
 *
 * Runs once per payout: season_payouts.emails_sent_at is set after the last
 * batch is accepted, and a run with it set is never emailed again. Each batch
 * of 100 carries a Resend idempotency key, so a retry within 24h of a partial
 * failure skips batches that already went out. Reads are paginated: PostgREST
 * caps a response at 1000 rows.
 *
 * Called by triggerSeasonPayout (src/app/admin/actions.ts) after a payout
 * completes, and by scripts/send-season-payout-emails.ts for reruns.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { renderSeasonPayoutEmail } from '@/lib/email/season-payout'
import {
  unsubscribeOneClickUrl,
  unsubscribePageUrl,
} from '@/lib/email/unsubscribe-token'

const SITE_URL = 'https://sportystocks.com'
const FROM = 'Sporty Stocks <notifications@sportystocks.com>'
const INTERNAL_DOMAIN = '@sportystocks.com'
const PAGE = 1000
const BATCH = 100
// Resend's default limit is 2 requests a second.
const SEND_GAP_MS = 600

export interface SeasonPayoutEmailSummary {
  status: 'sent' | 'partial' | 'already_sent' | 'dry_run'
  settledPlayers: number
  eligible: number
  sent: number
  skipped: {
    noEmail: number
    optedOut: number
    house: number
    internal: number
  }
  errors: string[]
}

interface PlayerSettlement {
  championShares: number
  amount: number
  retiredTeamIds: Set<string>
}

async function fetchAll<T>(
  build: (
    from: number,
    to: number
  ) => PromiseLike<{
    data: T[] | null
    error: { message: string } | null
  }>
): Promise<T[]> {
  const rows: T[] = []
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await build(offset, offset + PAGE - 1)
    if (error) throw new Error(error.message)
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE) return rows
  }
}

function chunk<T>(items: T[], size: number) {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size)
    out.push(items.slice(i, i + size))
  return out
}

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase configuration not found')
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export async function sendSeasonPayoutEmails(
  payoutId: string,
  options: { dryRun?: boolean; db?: SupabaseClient } = {}
): Promise<SeasonPayoutEmailSummary> {
  const db = options.db ?? serviceClient()
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret) throw new Error('Supabase configuration not found')

  const { data: payout, error: payoutError } = await db
    .from('season_payouts')
    .select(
      'id, sport, status, champion_team_id, payout_per_share, emails_sent_at'
    )
    .eq('id', payoutId)
    .single()
  if (payoutError || !payout)
    throw new Error(payoutError?.message ?? 'Season payout not found')
  if (payout.status !== 'COMPLETED')
    throw new Error(
      `Season payout is ${String(payout.status).toLowerCase()}, not completed`
    )

  const summary: SeasonPayoutEmailSummary = {
    status: options.dryRun ? 'dry_run' : 'sent',
    settledPlayers: 0,
    eligible: 0,
    sent: 0,
    skipped: { noEmail: 0, optedOut: 0, house: 0, internal: 0 },
    errors: [],
  }
  if (payout.emails_sent_at && !options.dryRun)
    return { ...summary, status: 'already_sent' }

  const teams = new Map(
    (
      await fetchAll<{ id: string; team_name: string }>((a, b) =>
        db
          .from('teams')
          .select('id, team_name')
          .eq('sport', payout.sport)
          .order('id')
          .range(a, b)
      )
    ).map((t) => [t.id, t.team_name])
  )
  const championName = teams.get(payout.champion_team_id)
  if (!championName) throw new Error('Champion team not found')

  const settlements = new Map<string, PlayerSettlement>()
  for (const tx of await fetchAll<{
    user_id: string
    type: string
    team_id: string
    quantity: number
    amount: number
  }>((a, b) =>
    db
      .from('transactions')
      .select('user_id, type, team_id, quantity, amount')
      .eq('season_payout_id', payoutId)
      .eq('status', 'COMPLETED')
      .order('id')
      .range(a, b)
  )) {
    const s = settlements.get(tx.user_id) ?? {
      championShares: 0,
      amount: 0,
      retiredTeamIds: new Set<string>(),
    }
    if (tx.type === 'CHAMPIONSHIP') s.championShares += Number(tx.quantity)
    else s.retiredTeamIds.add(tx.team_id)
    s.amount += Number(tx.amount)
    settlements.set(tx.user_id, s)
  }
  summary.settledPlayers = settlements.size

  const house = new Set(
    (
      await fetchAll<{ user_id: string }>((a, b) =>
        db.from('house_accounts').select('user_id').order('user_id').range(a, b)
      )
    ).map((r) => r.user_id)
  )

  // Sorted so a retry builds the same batches under the same idempotency keys.
  const recipients: Array<{ id: string; email: string }> = []
  for (const ids of chunk([...settlements.keys()].sort(), BATCH)) {
    const { data, error } = await db
      .from('users')
      .select('id, email, email_notifications')
      .in('id', ids)
    if (error) throw new Error(error.message)
    const byId = new Map((data ?? []).map((u) => [u.id as string, u]))
    for (const id of ids) {
      const user = byId.get(id)
      if (house.has(id)) summary.skipped.house++
      else if (!user?.email) summary.skipped.noEmail++
      else if (user.email_notifications === false) summary.skipped.optedOut++
      else if (String(user.email).toLowerCase().endsWith(INTERNAL_DOMAIN))
        summary.skipped.internal++
      else recipients.push({ id, email: user.email as string })
    }
  }
  summary.eligible = recipients.length
  if (options.dryRun) return summary

  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) throw new Error('RESEND_API_KEY is not set')
  const resend = new Resend(apiKey)

  const batches = chunk(recipients, BATCH)
  for (const [index, batch] of batches.entries()) {
    const emails = batch.map(({ id, email }) => {
      const s = settlements.get(id)!
      const rendered = renderSeasonPayoutEmail({
        sport: payout.sport,
        championName,
        championShares: s.championShares,
        payoutPerShare: Number(payout.payout_per_share),
        amount: s.amount,
        retiredTeams: [...s.retiredTeamIds]
          .map((teamId) => teams.get(teamId) ?? '')
          .filter(Boolean)
          .sort(),
        unsubscribeUrl: unsubscribePageUrl(SITE_URL, id, secret),
        oneClickUnsubscribeUrl: unsubscribeOneClickUrl(SITE_URL, id, secret),
        appUrl: SITE_URL,
      })
      return {
        from: FROM,
        to: [email],
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
        headers: rendered.headers,
      }
    })
    const { error } = await resend.batch.send(emails, {
      idempotencyKey: `season-payout/${payoutId}/${index}`,
    })
    // Batch numbers only in logs, never addresses.
    if (error)
      summary.errors.push(
        `Batch ${index + 1}/${batches.length}: ${error.message}`
      )
    else summary.sent += batch.length
    if (index < batches.length - 1)
      await new Promise((resolve) => setTimeout(resolve, SEND_GAP_MS))
  }

  if (summary.errors.length) {
    summary.status = 'partial'
    return summary
  }
  const { error: markError } = await db
    .from('season_payouts')
    .update({ emails_sent_at: new Date().toISOString() })
    .eq('id', payoutId)
  if (markError)
    summary.errors.push(`Emails sent but not recorded: ${markError.message}`)
  return summary
}

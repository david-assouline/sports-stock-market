/**
 * Win-back email.
 *
 *   npx tsx scripts/win-back-dormant.ts [--sample-out <file.html>]
 *   npx tsx scripts/win-back-dormant.ts --send --confirm <eligible count>
 *
 * Selects dormant players: signed up between --from and --to (default
 * 2026-02-01 to 2026-10-01, i.e. Feb-Sep 2026), never opened the new app (no
 * game_visits rows), still hold shares, have an email address and have not
 * turned email off (users.email_notifications). House accounts are skipped.
 * Prints counts and writes one rendered sample to --sample-out.
 *
 * Without --send nothing is sent. --send also needs --confirm with the exact
 * eligible count from a dry run, so a changed audience stops the send. Each
 * player's email carries a Resend idempotency key, so a rerun within 24h
 * skips anyone already emailed. Reads use the service role and are
 * paginated: PostgREST caps a response at 1000 rows.
 */

import { writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { config } from 'dotenv'
import { Resend } from 'resend'
import { z } from 'zod'
import { renderWinBackEmail } from '../src/lib/email/win-back'
import {
  unsubscribeOneClickUrl,
  unsubscribePageUrl,
} from '../src/lib/email/unsubscribe-token'

const SITE_URL = 'https://sportystocks.com'
const PAGE = 1000
const CHUNK = 100
const FROM = 'Sporty Stocks <notifications@sportystocks.com>'
const CAMPAIGN = 'win-back-2026-10'
// Resend's default limit is 2 requests a second.
const SEND_GAP_MS = 600
// Stands in for a real player in the sample's unsubscribe links, so the file
// on disk never holds a working link for anyone.
const SAMPLE_USER_ID = '00000000-0000-4000-8000-000000000000'

const argsSchema = z.object({
  send: z.boolean(),
  confirm: z.coerce.number().int().positive().optional(),
  from: z.iso.date(),
  to: z.iso.date(),
  sampleOut: z.string().min(1),
})

function parseArgs(argv: string[]) {
  const value = (flag: string) => {
    const i = argv.indexOf(flag)
    return i === -1 ? undefined : argv[i + 1]
  }
  return argsSchema.parse({
    send: argv.includes('--send'),
    confirm: value('--confirm'),
    from: value('--from') ?? '2026-02-01',
    to: value('--to') ?? '2026-10-01',
    sampleOut: value('--sample-out') ?? join(tmpdir(), 'win-back-sample.html'),
  })
}

const userSchema = z.object({
  id: z.uuid(),
  email: z.string().nullable(),
  email_notifications: z.boolean(),
  created_at: z.string(),
})
const holdingSchema = z.object({
  user_id: z.uuid(),
  team_id: z.uuid(),
  quantity: z.coerce.number(),
})
const priceSchema = z.object({
  team_id: z.uuid(),
  current_price: z.coerce.number(),
})
const userIdSchema = z.object({ user_id: z.uuid() })

type Page = { data: unknown[] | null; error: { message: string } | null }

/** Every row of a query, 1000 at a time. `build` must order by a unique key. */
async function fetchAll<T>(
  schema: z.ZodType<T>,
  build: (from: number, to: number) => PromiseLike<Page>
): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1)
    if (error) throw new Error(error.message)
    const page = z.array(schema).parse(data ?? [])
    rows.push(...page)
    if (page.length < PAGE) return rows
  }
}

function chunks<T>(items: T[]): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += CHUNK)
    out.push(items.slice(i, i + CHUNK))
  return out
}

async function select(db: SupabaseClient, from: string, to: string) {
  const users = await fetchAll(userSchema, (a, b) =>
    db
      .from('users')
      .select('id, email, email_notifications, created_at')
      .gte('created_at', from)
      .lt('created_at', to)
      .order('id')
      .range(a, b)
  )
  const ids = users.map((u) => u.id)

  const visited = new Set<string>()
  const holdings: z.infer<typeof holdingSchema>[] = []
  for (const chunk of chunks(ids)) {
    for (const row of await fetchAll(userIdSchema, (a, b) =>
      db
        .from('game_visits')
        .select('user_id')
        .in('user_id', chunk)
        .order('user_id')
        .order('day')
        .range(a, b)
    ))
      visited.add(row.user_id)
    holdings.push(
      ...(await fetchAll(holdingSchema, (a, b) =>
        db
          .from('holdings')
          .select('user_id, team_id, quantity')
          .in('user_id', chunk)
          .gt('quantity', 0)
          .order('id')
          .range(a, b)
      ))
    )
  }

  const house = new Set(
    (
      await fetchAll(userIdSchema, (a, b) =>
        db.from('house_accounts').select('user_id').order('user_id').range(a, b)
      )
    ).map((r) => r.user_id)
  )
  const prices = new Map(
    (
      await fetchAll(priceSchema, (a, b) =>
        db
          .from('team_prices')
          .select('team_id, current_price')
          .order('team_id')
          .range(a, b)
      )
    ).map((p) => [p.team_id, p.current_price])
  )

  const portfolios = new Map<string, { teams: Set<string>; value: number }>()
  for (const h of holdings) {
    const p = portfolios.get(h.user_id) ?? { teams: new Set(), value: 0 }
    p.teams.add(h.team_id)
    p.value += h.quantity * (prices.get(h.team_id) ?? 0)
    portfolios.set(h.user_id, p)
  }

  const counts = {
    signedUpInWindow: users.length,
    noEmail: 0,
    emailTurnedOff: 0,
    openedNewApp: 0,
    houseAccount: 0,
    noHoldings: 0,
    eligible: 0,
  }
  const eligible: {
    id: string
    email: string
    teamCount: number
    value: number
  }[] = []
  for (const user of users) {
    const portfolio = portfolios.get(user.id)
    if (!user.email?.trim()) counts.noEmail++
    else if (!user.email_notifications) counts.emailTurnedOff++
    else if (visited.has(user.id)) counts.openedNewApp++
    else if (house.has(user.id)) counts.houseAccount++
    else if (!portfolio) counts.noHoldings++
    else {
      counts.eligible++
      eligible.push({
        id: user.id,
        email: user.email.trim(),
        teamCount: portfolio.teams.size,
        value: Math.round(portfolio.value * 100) / 100,
      })
    }
  }
  return { counts, eligible }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))

  config({ path: '.env.local', quiet: true })
  const env = z
    .object({
      NEXT_PUBLIC_SUPABASE_URL: z.url(),
      SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
      RESEND_API_KEY: z.string().min(1).optional(),
    })
    .parse(process.env)
  const db = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const { counts, eligible } = await select(db, args.from, args.to)
  if (args.send) return send(env, eligible, args.confirm)
  console.log(
    `Win-back dry run, signed up ${args.from} to ${args.to} (exclusive)`
  )
  console.table(counts)

  if (eligible.length === 0) {
    console.log('No eligible players; no sample written.')
    return
  }

  const values = eligible.map((e) => e.value).sort((a, b) => a - b)
  const teamCounts = eligible.map((e) => e.teamCount).sort((a, b) => a - b)
  const mid = (list: number[]) => list[Math.floor(list.length / 2)] ?? 0
  console.log(
    `Portfolio value (Sporty Coins): min ${values[0]}, median ${mid(values)}, max ${values[values.length - 1]}, total ${Math.round(values.reduce((s, v) => s + v, 0) * 100) / 100}`
  )
  console.log(
    `Teams held: min ${teamCounts[0]}, median ${mid(teamCounts)}, max ${teamCounts[teamCounts.length - 1]}`
  )

  // The median-value player stands in for the sample; links use a dummy id.
  const sample = [...eligible].sort((a, b) => a.value - b.value)[
    Math.floor(eligible.length / 2)
  ]
  if (!sample) return
  const secret = env.SUPABASE_SERVICE_ROLE_KEY
  const email = renderWinBackEmail({
    teamCount: sample.teamCount,
    portfolioValue: sample.value,
    unsubscribeUrl: unsubscribePageUrl(SITE_URL, SAMPLE_USER_ID, secret),
    oneClickUnsubscribeUrl: unsubscribeOneClickUrl(
      SITE_URL,
      SAMPLE_USER_ID,
      secret
    ),
    appUrl: SITE_URL,
  })
  writeFileSync(args.sampleOut, email.html, { mode: 0o600 })
  console.log(`Subject: ${email.subject}`)
  console.log(
    `Sample (${sample.teamCount} teams, ${sample.value} Sporty Coins): ${args.sampleOut}`
  )
  console.log(`Would email ${eligible.length} players. Nothing was sent.`)
}

async function send(
  env: { SUPABASE_SERVICE_ROLE_KEY: string; RESEND_API_KEY?: string },
  eligible: { id: string; email: string; teamCount: number; value: number }[],
  confirm: number | undefined
) {
  if (!env.RESEND_API_KEY) throw new Error('RESEND_API_KEY is not set.')
  if (confirm !== eligible.length)
    throw new Error(
      `--confirm ${confirm ?? '(missing)'} does not match ${eligible.length} eligible players; rerun the dry run.`
    )
  const resend = new Resend(env.RESEND_API_KEY)
  const secret = env.SUPABASE_SERVICE_ROLE_KEY
  let sent = 0
  const failed: string[] = []
  for (const player of eligible) {
    const oneClick = unsubscribeOneClickUrl(SITE_URL, player.id, secret)
    const email = renderWinBackEmail({
      teamCount: player.teamCount,
      portfolioValue: player.value,
      unsubscribeUrl: unsubscribePageUrl(SITE_URL, player.id, secret),
      oneClickUnsubscribeUrl: oneClick,
      appUrl: SITE_URL,
    })
    const { error } = await resend.emails.send(
      {
        from: FROM,
        to: [player.email],
        subject: email.subject,
        html: email.html,
        text: email.text,
        headers: email.headers,
      },
      { idempotencyKey: `${CAMPAIGN}/${player.id}` }
    )
    // Player ids only in logs, never addresses.
    if (error) failed.push(`${player.id}: ${error.message}`)
    else sent++
    await new Promise((resolve) => setTimeout(resolve, SEND_GAP_MS))
  }
  console.log(`Sent ${sent} of ${eligible.length}.`)
  if (failed.length) {
    console.error(`Failed ${failed.length}:\n${failed.join('\n')}`)
    process.exitCode = 1
  }
}

void main().catch((error: unknown) => {
  console.error(
    'Win-back run failed.',
    error instanceof Error ? error.message : error
  )
  process.exitCode = 1
})

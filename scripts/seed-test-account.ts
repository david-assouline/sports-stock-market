/**
 * ONE-TIME SETUP for the shared QA / App Review test account. Run it once; after
 * that everyone signs in with the login in docs/test-account.credentials.md.
 * Re-run only to reset the account's data. See docs/test-account.md.
 *
 * - Account: TEST_ACCOUNT_EMAIL (default appreview@sportystocks.com), email
 *   pre-confirmed, username "appreview".
 * - Password: TEST_ACCOUNT_PASSWORD from .env.local. If missing, a strong one is
 *   generated and appended to .env.local (git-ignored). It is never printed.
 * - Data: balance reset to 1,000 SC, then three teams bought through the real
 *   execute_buy RPC as the test user, plus 14 days of portfolio snapshots so
 *   the Home chart has history. Re-running resets everything.
 *
 * Usage:
 *   npx tsx scripts/seed-test-account.ts            # dry run, writes nothing
 *   npx tsx scripts/seed-test-account.ts --execute  # create / reset + seed
 */

import { randomBytes } from 'node:crypto'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'

import { createClient } from '@supabase/supabase-js'
import { config } from 'dotenv'

config({ path: '.env.local' })

const EXECUTE = process.argv.includes('--execute')
const EMAIL = process.env.TEST_ACCOUNT_EMAIL ?? 'appreview@sportystocks.com'
const USERNAME = 'appreview'
const CREDENTIALS_DOC = 'docs/test-account.credentials.md'
const START_BALANCE = 1000
/** Teams to buy: spread across leagues, moderate prices, never locked. */
const BUYS: { league: string; quantity: number }[] = [
  { league: 'NBA', quantity: 40 },
  { league: 'NFL', quantity: 50 },
  { league: 'NHL', quantity: 45 },
]

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !anonKey || !serviceKey) {
  throw new Error(
    'Need NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY in .env.local'
  )
}

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

function ensurePassword(): string {
  const existing = process.env.TEST_ACCOUNT_PASSWORD
  if (existing) return existing
  const generated = randomBytes(18).toString('base64url')
  if (EXECUTE) {
    const env = readFileSync('.env.local', 'utf8')
    appendFileSync(
      '.env.local',
      `${env.endsWith('\n') ? '' : '\n'}# QA / App Review test account (scripts/seed-test-account.ts)\nTEST_ACCOUNT_EMAIL=${EMAIL}\nTEST_ACCOUNT_PASSWORD=${generated}\n`
    )
    console.log(
      'Generated a password and saved it to .env.local as TEST_ACCOUNT_PASSWORD.'
    )
  }
  return generated
}

async function findUserId(): Promise<string | null> {
  const { data, error } = await admin
    .from('users')
    .select('id')
    .eq('email', EMAIL)
    .maybeSingle()
  if (error) throw error
  return data?.id ?? null
}

async function main() {
  console.log(`${EXECUTE ? 'EXECUTE' : 'DRY RUN'}: test account ${EMAIL}`)
  const password = ensurePassword()

  let userId = await findUserId()
  console.log(
    userId
      ? `Account exists (${userId}); it will be reset.`
      : 'Account does not exist; it will be created.'
  )

  const { data: market, error: marketError } = await admin.rpc('get_market')
  if (marketError) throw marketError
  type Row = {
    id: string
    full_name: string
    sport: string
    price: number | string
    is_locked: boolean
  }
  const picks = BUYS.map(({ league, quantity }) => {
    const candidates = (market as Row[])
      .filter((t) => t.sport === league && !t.is_locked)
      .sort((a, b) => Number(b.price) - Number(a.price))
    // Mid-priced team: affordable, but with enough movement to be interesting.
    const team = candidates[Math.floor(candidates.length / 4)]
    return team ? { team, quantity } : null
  }).filter((p): p is { team: Row; quantity: number } => p !== null)

  const planned = picks.reduce(
    (sum, p) => sum + Number(p.team.price) * p.quantity,
    0
  )
  for (const p of picks) {
    console.log(
      `  buy ${p.quantity} × ${p.team.full_name} @ ${Number(p.team.price).toFixed(2)} SC`
    )
  }
  console.log(`  ≈ ${planned.toFixed(2)} SC of ${START_BALANCE} SC`)
  if (planned > START_BALANCE)
    throw new Error(
      'Planned buys exceed the starting balance; lower quantities.'
    )

  if (!EXECUTE) {
    console.log('Dry run complete. Re-run with --execute to apply.')
    return
  }

  // 1. Create or reset the auth user.
  if (!userId) {
    const { data, error } = await admin.auth.admin.createUser({
      email: EMAIL,
      password,
      email_confirm: true,
      user_metadata: { username: USERNAME },
    })
    if (error) throw error
    userId = data.user.id
  } else {
    const { error } = await admin.auth.admin.updateUserById(userId, {
      password,
      email_confirm: true,
    })
    if (error) throw error
  }

  // 2. Reset the profile and data (service role bypasses RLS).
  for (const table of [
    'holdings',
    'portfolio_history',
    'transactions',
  ] as const) {
    const { error } = await admin.from(table).delete().eq('user_id', userId)
    if (error) throw error
  }
  const { error: resetError } = await admin
    .from('users')
    .update({
      username: USERNAME,
      balance: START_BALANCE,
      deposits: START_BALANCE,
      rank: null,
    })
    .eq('id', userId)
  if (resetError) throw resetError

  // 3. Trade as the user through the real RPCs.
  const userClient = createClient(url!, anonKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { error: signInError } = await userClient.auth.signInWithPassword({
    email: EMAIL,
    password,
  })
  if (signInError) throw signInError
  for (const p of picks) {
    const { error } = await userClient.rpc('execute_buy', {
      p_team_id: p.team.id,
      p_quantity: p.quantity,
    })
    if (error)
      throw new Error(`Buy ${p.team.full_name} failed: ${error.message}`)
  }
  await userClient.auth.signOut()

  // 4. Fourteen daily snapshots ending at today's real value.
  const { data: profile } = await admin
    .from('users')
    .select('balance')
    .eq('id', userId)
    .single()
  const { data: holdings } = await admin
    .from('holdings')
    .select('quantity, total_cost, team_id')
    .eq('user_id', userId)
  const priceById = new Map(
    (market as Row[]).map((t) => [t.id, Number(t.price)])
  )
  const cash = Number(profile?.balance ?? 0)
  const holdingsValue = (holdings ?? []).reduce(
    (s, h) => s + h.quantity * (priceById.get(h.team_id) ?? 0),
    0
  )
  const cost = (holdings ?? []).reduce((s, h) => s + Number(h.total_cost), 0)
  const today = cash + holdingsValue
  const snapshots = Array.from({ length: 14 }, (_, i) => {
    const day = 13 - i
    const t = i / 13
    const value =
      START_BALANCE +
      (today - START_BALANCE) * t +
      Math.sin(i * 1.7) * 6 * (1 - t)
    const hv = Math.max(0, value - cash)
    return {
      user_id: userId,
      total_value: Math.round(value * 100) / 100,
      cash_balance: cash,
      holdings_value: Math.round(hv * 100) / 100,
      unrealized_gain_loss: Math.round((hv - cost) * 100) / 100,
      unrealized_gain_loss_percent:
        cost > 0 ? Math.round(((hv - cost) / cost) * 10000) / 100 : 0,
      breakdown: [],
      snapshot_at: new Date(Date.now() - day * 86_400_000).toISOString(),
    }
  })
  const { error: snapError } = await admin
    .from('portfolio_history')
    .insert(snapshots)
  if (snapError) throw snapError

  // 5. Write the login to a git-ignored doc so the team can just use it.
  writeFileSync(
    CREDENTIALS_DOC,
    `# Test account login (git-ignored, do not commit)\n\n` +
      `Created ${new Date().toISOString().slice(0, 10)} by scripts/seed-test-account.ts. See docs/test-account.md.\n\n` +
      `| | |\n|---|---|\n| Email | ${EMAIL} |\n| Password | ${password} |\n| Username | ${USERNAME} |\n` +
      `| Sign in with | Email + password (Sign in tab) |\n`
  )

  console.log(
    `Done. ${EMAIL}: ${picks.length} teams, balance ${cash.toFixed(2)} SC, value ${today.toFixed(2)} SC.`
  )
  console.log(`Login written to ${CREDENTIALS_DOC} (git-ignored).`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})

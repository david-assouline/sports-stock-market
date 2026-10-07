/** One-time owner-authorized allocation; saved plan is the immutable cohort.
 * node scripts/allocate-empty-portfolios.mjs --plan
 * node scripts/allocate-empty-portfolios.mjs --execute backups/<plan>.json
 * node scripts/allocate-empty-portfolios.mjs --verify backups/<plan>.json
 * Never retry an uncertain RPC outcome: inspect receipts and run --verify.
 */
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { config } from 'dotenv'
import { z } from 'zod'
import { planPortfolio } from './empty-portfolio-plan.mjs'

config({ path: '.env.local', quiet: true })
const env = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: z.url(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  })
  .parse(process.env)
const db = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
)
const cents = (n) => Math.round(Number(n) * 100)
const day = (date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(
    new Date(date)
  )
const profileColumns =
  'id,balance,deposits,has_completed_first_trade,last_trade_at,created_at,referral_count,referral_earnings'
async function query(request) {
  const { data, error } = await request
  if (error) throw new Error(`${error.code}: ${error.message}`)
  return data
}
async function all(table, columns = '*', order = 'id') {
  const rows = []
  for (let offset = 0; ; offset += 1000) {
    const page = await query(
      db
        .from(table)
        .select(columns)
        .order(order)
        .range(offset, offset + 999)
    )
    rows.push(...page)
    if (page.length < 1000) return rows
  }
}
async function snapshot() {
  const [users, holdings, referrals] = await Promise.all([
    all('users', profileColumns),
    all('holdings'),
    all('referrals', '*', 'referred_id'),
  ])
  return { users, holdings, referrals }
}
const save = (path, data) =>
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 })
const positionSchema = z.object({
  team_id: z.uuid(),
  quantity: z.int().positive(),
  price: z.number().min(0.5),
})
const planSchema = z.object({
  capturedAt: z.iso.datetime(),
  quoteDay: z.string(),
  allocations: z.array(
    z.object({
      userId: z.uuid(),
      balance: z.number().nonnegative(),
      positions: z.array(positionSchema),
      spent: z.int().nonnegative(),
      remainder: z.int().nonnegative(),
    })
  ),
  before: z.object({
    users: z.array(z.record(z.string(), z.unknown())),
    holdings: z.array(z.record(z.string(), z.unknown())),
    referrals: z.array(z.record(z.string(), z.unknown())),
  }),
})
function args(plan, entry, dryRun) {
  return {
    p_user_id: entry.userId,
    p_expected_balance: entry.balance,
    p_created_before: plan.capturedAt,
    p_quote_day: plan.quoteDay,
    p_allocations: entry.positions,
    p_dry_run: dryRun,
  }
}
async function makePlan() {
  const capturedAt = new Date().toISOString()
  const quoteDay = day(capturedAt)
  const before = await snapshot()
  const [prices, settings, payouts] = await Promise.all([
    query(
      db
        .from('team_prices')
        .select(
          'team_id,current_price,last_updated,teams!inner(sport,is_locked)'
        )
    ),
    query(db.from('sport_settings').select('sport,is_active')),
    query(db.from('season_payouts').select('sport').eq('status', 'PENDING')),
  ])
  const active = new Set(
    settings.filter((s) => s.is_active).map((s) => s.sport)
  )
  const pending = new Set(payouts.map((s) => s.sport))
  const teams = prices
    .filter(
      (p) =>
        active.has(p.teams.sport) &&
        !pending.has(p.teams.sport) &&
        !p.teams.is_locked &&
        cents(p.current_price) >= 50 &&
        day(p.last_updated) === quoteDay
    )
    .map((p) => ({ id: p.team_id, cents: cents(p.current_price) }))
  if (!teams.length) throw new Error('No eligible quotes updated today')
  const owned = new Set(before.holdings.map((h) => h.user_id))
  const allocations = before.users
    .filter((u) => u.created_at <= capturedAt && !owned.has(u.id))
    .map((u) => ({
      userId: u.id,
      balance: Number(u.balance),
      ...planPortfolio(cents(u.balance), teams),
    }))
  const plan = { capturedAt, quoteDay, teams, prices, before, allocations }
  mkdirSync('backups', { recursive: true, mode: 0o700 })
  const path = `backups/empty-portfolios-${capturedAt.replaceAll(':', '-')}.json`
  save(path, plan)
  for (const entry of allocations.filter((e) => e.positions.length)) {
    const result = await query(
      db.rpc('allocate_empty_portfolio', args(plan, entry, true))
    )
    assert.equal(result.status, 'DRY_RUN')
    assert.equal(cents(result.spent), entry.spent)
  }
  console.log(
    JSON.stringify(
      {
        plan: path,
        users: allocations.length,
        eligibleTeams: teams.length,
        spentSC: allocations.reduce((sum, e) => sum + e.spent, 0) / 100,
        remainderSC: allocations.reduce((sum, e) => sum + e.remainder, 0) / 100,
        positions: allocations.reduce((sum, e) => sum + e.positions.length, 0),
        fullSpendUsers: allocations.filter((e) => e.remainder === 0).length,
        dryRunValidated: true,
      },
      null,
      2
    )
  )
}
async function verify(plan, path) {
  const after = await snapshot()
  const ledger = await all('transactions')
  const allocations = ledger.filter(
    (t) => t.type === 'ALLOCATION' && t.created_at >= plan.capturedAt
  )
  const cohort = new Map(plan.allocations.map((e) => [e.userId, e]))
  assert.deepEqual(
    after.referrals,
    plan.before.referrals,
    'Referral state changed'
  )
  let positions = 0
  for (const previous of plan.before.users) {
    const current = after.users.find((u) => u.id === previous.id)
    assert.ok(current, 'Captured account disappeared')
    const entry = cohort.get(previous.id)
    for (const key of [
      'deposits',
      'has_completed_first_trade',
      'last_trade_at',
      'referral_count',
      'referral_earnings',
    ]) {
      assert.deepEqual(
        current[key],
        previous[key],
        `${key} changed for ${previous.id}`
      )
    }
    if (!entry) {
      assert.equal(
        cents(current.balance),
        cents(previous.balance),
        'Existing holder balance changed'
      )
      assert.deepEqual(
        after.holdings.filter((h) => h.user_id === previous.id),
        plan.before.holdings.filter((h) => h.user_id === previous.id),
        'Existing holdings changed'
      )
      continue
    }
    assert.equal(
      cents(current.balance),
      entry.remainder,
      'Remaining balance mismatch'
    )
    const hs = after.holdings.filter((h) => h.user_id === entry.userId)
    assert.equal(hs.length, entry.positions.length)
    for (const p of entry.positions) {
      const holding = hs.find((h) => h.team_id === p.team_id)
      assert.ok(holding)
      assert.equal(holding.quantity, p.quantity)
      assert.equal(cents(holding.average_cost), cents(p.price))
      assert.equal(cents(holding.total_cost), p.quantity * cents(p.price))
      assert.equal(day(holding.first_purchased_at), plan.quoteDay)
      const ts = allocations.filter(
        (t) => t.user_id === entry.userId && t.team_id === p.team_id
      )
      assert.equal(
        ts.reduce((n, t) => n + t.quantity, 0),
        p.quantity
      )
      assert.equal(
        ts.reduce((n, t) => n + cents(t.amount), 0),
        -p.quantity * cents(p.price)
      )
      assert.ok(
        ts.every(
          (t) =>
            cents(t.price_per_share) === cents(p.price) &&
            t.status === 'COMPLETED' &&
            t.quantity <= 500 &&
            day(t.created_at) === plan.quoteDay
        )
      )
    }
    assert.equal(
      cents(current.balance) + hs.reduce((n, h) => n + cents(h.total_cost), 0),
      cents(previous.balance)
    )
    positions += hs.length
  }
  assert.ok(
    allocations.every((t) => cohort.has(t.user_id)),
    'Allocation outside cohort'
  )
  const summary = {
    verified: true,
    users: plan.allocations.length,
    positions,
    transactions: allocations.length,
    spentSC: plan.allocations.reduce((n, e) => n + e.spent, 0) / 100,
    remainingSC: plan.allocations.reduce((n, e) => n + e.remainder, 0) / 100,
    existingHolderUsersUnchanged:
      plan.before.users.length - plan.allocations.length,
    firstTradeAndReferralStateUnchanged: true,
  }
  save(`${path}.after.json`, {
    checkedAt: new Date().toISOString(),
    summary,
    after,
    allocations,
  })
  console.log(JSON.stringify(summary, null, 2))
}
async function main() {
  const [mode, path] = process.argv.slice(2)
  if (mode === '--plan') return makePlan()
  if (
    !['--execute', '--verify'].includes(mode) ||
    !path?.startsWith('backups/')
  ) {
    throw new Error(
      'Use --plan, --execute backups/<plan>.json, or --verify backups/<plan>.json'
    )
  }
  const plan = planSchema.parse(JSON.parse(readFileSync(path, 'utf8')))
  if (mode === '--verify') return verify(plan, path)
  assert.equal(plan.quoteDay, day(new Date()), 'Saved plan is not from today')
  const receipts = []
  for (const entry of plan.allocations.filter((e) => e.positions.length)) {
    // Recheck cohort/quotes under the user lock, then commit the account once.
    // There is deliberately no automatic retry of a write with unknown outcome.
    const result = await query(
      db.rpc('allocate_empty_portfolio', args(plan, entry, false))
    )
    assert.equal(
      result.status,
      'ALLOCATED',
      'User already has holdings; stop and inspect'
    )
    assert.equal(cents(result.spent), entry.spent)
    assert.equal(cents(result.balance_after), entry.remainder)
    receipts.push({ userId: entry.userId, ...result })
    save(`${path}.receipts.json`, receipts)
    if (receipts.length % 25 === 0)
      console.log(
        `Allocated ${receipts.length}/${plan.allocations.length} users`
      )
  }
  await verify(plan, path)
}
main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})

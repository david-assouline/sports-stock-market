/** One-time owner-authorized re-roll of the October 7 seeded portfolios.
 * The October 7 planner made exact change with the fewest shares, which always
 * reached for the priciest team, so every seeded account looked alike.
 * Scope: accounts 7+ days old with ALLOCATION entries and no BUY/SELL ever.
 * node scripts/reallocate-seeded-portfolios.mjs --plan
 * node scripts/reallocate-seeded-portfolios.mjs --execute backups/<plan>.json
 * node scripts/reallocate-seeded-portfolios.mjs --verify backups/<plan>.json
 * node scripts/reallocate-seeded-portfolios.mjs --restore-sql backups/<plan>.json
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
  const [users, holdings, transactions] = await Promise.all([
    all('users', profileColumns),
    all('holdings'),
    all('transactions'),
  ])
  return { users, holdings, transactions }
}
const save = (path, data) =>
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 })
const groupBy = (rows, key) => {
  const map = new Map()
  for (const row of rows) {
    if (!map.has(row[key])) map.set(row[key], [])
    map.get(row[key]).push(row)
  }
  return map
}
/** Seeded shares per team, from the ALLOCATION ledger, in integer cents. */
function seeded(transactions) {
  const byTeam = new Map()
  for (const t of transactions.filter((t) => t.type === 'ALLOCATION')) {
    const leg = byTeam.get(t.team_id) ?? { quantity: 0, cost: 0 }
    leg.quantity += t.quantity
    leg.cost -= cents(t.amount)
    byTeam.set(t.team_id, leg)
  }
  return [...byTeam]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([team_id, leg]) => ({
      team_id,
      quantity: leg.quantity,
      cost: leg.cost / 100,
    }))
}
const positionSchema = z.object({
  team_id: z.uuid(),
  quantity: z.int().positive(),
  price: z.number().min(0.5),
})
const planSchema = z.object({
  capturedAt: z.iso.datetime(),
  createdBefore: z.iso.datetime(),
  quoteDay: z.string(),
  reallocations: z.array(
    z.object({
      userId: z.uuid(),
      balance: z.number().nonnegative(),
      seeded: z.array(
        z.object({
          team_id: z.uuid(),
          quantity: z.int().positive(),
          cost: z.number().nonnegative(),
        })
      ),
      positions: z.array(positionSchema),
      spent: z.int().nonnegative(),
      remainder: z.int().nonnegative(),
    })
  ),
  before: z.object({
    users: z.array(z.record(z.string(), z.unknown())),
    holdings: z.array(z.record(z.string(), z.unknown())),
    transactions: z.array(z.record(z.string(), z.unknown())),
  }),
})
function args(plan, entry, dryRun) {
  return {
    p_user_id: entry.userId,
    p_expected_balance: entry.balance,
    p_expected_allocation: entry.seeded,
    p_created_before: plan.createdBefore,
    p_quote_day: plan.quoteDay,
    p_allocations: entry.positions,
    p_dry_run: dryRun,
  }
}
async function makePlan() {
  const capturedAt = new Date().toISOString()
  const createdBefore = new Date(
    Date.parse(capturedAt) - 7 * 86_400_000
  ).toISOString()
  const quoteDay = day(capturedAt)
  const before = await snapshot()
  const [prices, settings, payouts] = await Promise.all([
    query(
      db
        .from('team_prices')
        .select(
          'team_id,current_price,last_updated,teams!inner(full_name,sport,is_locked)'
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

  const ledger = groupBy(before.transactions, 'user_id')
  const holdingsByUser = groupBy(before.holdings, 'user_id')
  const traded = (id) =>
    (ledger.get(id) ?? []).some((t) => t.type === 'BUY' || t.type === 'SELL')
  const wasSeeded = (id) =>
    (ledger.get(id) ?? []).some((t) => t.type === 'ALLOCATION')
  const old = (u) => u.created_at <= createdBefore
  const inScope = before.users.filter(
    (u) => old(u) && wasSeeded(u.id) && !traded(u.id)
  )
  const scope = {
    inScope: inScope.length,
    seededButNewerThan7Days: before.users.filter(
      (u) => !old(u) && wasSeeded(u.id)
    ).length,
    seededButTradedSince: before.users.filter(
      (u) => old(u) && wasSeeded(u.id) && traded(u.id)
    ).length,
    olderThan7DaysNeverSeeded: before.users.filter(
      (u) => old(u) && !wasSeeded(u.id)
    ).length,
  }
  const reallocations = inScope.map((u) => {
    const legs = seeded(ledger.get(u.id) ?? [])
    const refund = legs.reduce((n, l) => n + cents(l.cost), 0)
    return {
      userId: u.id,
      balance: Number(u.balance),
      seeded: legs,
      ...planPortfolio(cents(u.balance) + refund, teams),
    }
  })
  const plan = {
    capturedAt,
    createdBefore,
    quoteDay,
    scope,
    teams,
    prices,
    before,
    reallocations,
  }
  mkdirSync('backups', { recursive: true, mode: 0o700 })
  const path = `backups/reallocate-seeded-${capturedAt.replaceAll(':', '-')}.json`
  save(path, plan)
  for (const entry of reallocations) {
    const result = await query(
      db.rpc('reallocate_seeded_portfolio', args(plan, entry, true))
    )
    assert.equal(result.status, 'DRY_RUN', `${entry.userId} not dry-runnable`)
    assert.equal(cents(result.spent), entry.spent)
    assert.equal(cents(result.balance_after), entry.remainder)
  }
  const name = new Map(prices.map((p) => [p.team_id, p.teams.full_name]))
  const describe = (legs) =>
    legs.map((l) => `${l.quantity} ${name.get(l.team_id) ?? l.team_id}`)
  const sample = reallocations.slice(0, 5).map((e) => ({
    userId: e.userId,
    before: {
      balanceSC: e.balance,
      seeded: describe(e.seeded),
      otherHoldings: (holdingsByUser.get(e.userId) ?? []).length,
    },
    after: { balanceSC: e.remainder / 100, positions: describe(e.positions) },
  }))
  const holders = new Map()
  for (const e of reallocations)
    for (const p of e.positions)
      holders.set(p.team_id, (holders.get(p.team_id) ?? 0) + 1)
  console.log(
    JSON.stringify(
      {
        plan: path,
        scope,
        eligibleTeams: teams.length,
        spentSC: reallocations.reduce((n, e) => n + e.spent, 0) / 100,
        remainderSC: reallocations.reduce((n, e) => n + e.remainder, 0) / 100,
        distinctPortfolios: new Set(
          reallocations.map((e) =>
            e.positions.map((p) => `${p.team_id}:${p.quantity}`).join()
          )
        ).size,
        mostCommonTeamHolders: Math.max(0, ...holders.values()),
        sample,
        dryRunValidated: true,
      },
      null,
      2
    )
  )
}
async function verify(plan, path) {
  const after = await snapshot()
  const cohort = new Map(plan.reallocations.map((e) => [e.userId, e]))
  const afterLedger = groupBy(after.transactions, 'user_id')
  const beforeIds = new Set(plan.before.transactions.map((t) => t.id))
  for (const previous of plan.before.users) {
    const current = after.users.find((u) => u.id === previous.id)
    assert.ok(current, 'Captured account disappeared')
    for (const key of [
      'deposits',
      'has_completed_first_trade',
      'last_trade_at',
      'referral_count',
      'referral_earnings',
    ]) {
      assert.deepEqual(current[key], previous[key], `${key} changed`)
    }
    const entry = cohort.get(previous.id)
    if (!entry) continue
    assert.equal(cents(current.balance), entry.remainder, 'Balance mismatch')
    const ledger = afterLedger.get(entry.userId) ?? []
    assert.ok(
      ledger.every((t) => t.type !== 'BUY' && t.type !== 'SELL'),
      'Trade history written'
    )
    const fresh = ledger.filter((t) => t.type === 'ALLOCATION')
    assert.ok(
      fresh.every((t) => !beforeIds.has(t.id)),
      'Old allocation entry kept'
    )
    const expected = entry.positions.map((p) => ({
      team_id: p.team_id,
      quantity: p.quantity,
      cost: (p.quantity * cents(p.price)) / 100,
    }))
    assert.deepEqual(
      seeded(fresh),
      [...expected].sort((a, b) => (a.team_id < b.team_id ? -1 : 1))
    )
    // Reward shares and the new allocation together make up every holding.
    const rewards = groupBy(
      ledger.filter((t) => t.type === 'BONUS' && t.team_id),
      'team_id'
    )
    const hs = after.holdings.filter((h) => h.user_id === entry.userId)
    for (const h of hs) {
      const alloc = entry.positions.find((p) => p.team_id === h.team_id)
      const bonus = (rewards.get(h.team_id) ?? []).reduce(
        (n, t) => n + t.quantity,
        0
      )
      assert.equal(h.quantity, (alloc?.quantity ?? 0) + bonus, 'Share count')
    }
  }
  const summary = {
    verified: true,
    users: plan.reallocations.length,
    spentSC: plan.reallocations.reduce((n, e) => n + e.spent, 0) / 100,
    remainingSC: plan.reallocations.reduce((n, e) => n + e.remainder, 0) / 100,
    otherAccountsUnchanged: plan.before.users.length - cohort.size,
  }
  save(`${path}.after.json`, {
    checkedAt: new Date().toISOString(),
    summary,
    after,
  })
  console.log(JSON.stringify(summary, null, 2))
}
/** SQL that puts the cohort's holdings, balances and ledger back as captured. */
function restoreSql(plan, path) {
  const ids = plan.reallocations.map((e) => e.userId)
  const cohort = new Set(ids)
  const literal = (v) =>
    v === null || v === undefined
      ? 'NULL'
      : typeof v === 'number' || typeof v === 'boolean'
        ? String(v)
        : `'${String(v).replaceAll("'", "''")}'`
  const insert = (table, rows) => {
    if (!rows.length) return ''
    const columns = Object.keys(rows[0])
    const values = rows
      .map((r) => `(${columns.map((c) => literal(r[c])).join(',')})`)
      .join(',\n')
    return `INSERT INTO ${table}(${columns.join(',')}) VALUES\n${values};\n`
  }
  const list = ids.map(literal).join(',')
  const sql = [
    'BEGIN;',
    `DELETE FROM transactions WHERE type='ALLOCATION' AND user_id IN (${list});`,
    `DELETE FROM holdings WHERE user_id IN (${list});`,
    insert(
      'holdings',
      plan.before.holdings.filter((h) => cohort.has(h.user_id))
    ),
    insert(
      'transactions',
      plan.before.transactions.filter(
        (t) => cohort.has(t.user_id) && t.type === 'ALLOCATION'
      )
    ),
    ...plan.reallocations.map(
      (e) =>
        `UPDATE users SET balance=${e.balance} WHERE id=${literal(e.userId)};`
    ),
    'COMMIT;',
  ].join('\n')
  writeFileSync(`${path}.restore.sql`, `${sql}\n`, { mode: 0o600 })
  console.log(`Wrote ${path}.restore.sql (review before running)`)
}
async function main() {
  const [mode, path] = process.argv.slice(2)
  if (mode === '--plan') return makePlan()
  if (
    !['--execute', '--verify', '--restore-sql'].includes(mode) ||
    !path?.startsWith('backups/')
  ) {
    throw new Error(
      'Use --plan, or --execute/--verify/--restore-sql backups/<plan>.json'
    )
  }
  const plan = planSchema.parse(JSON.parse(readFileSync(path, 'utf8')))
  if (mode === '--verify') return verify(plan, path)
  if (mode === '--restore-sql') return restoreSql(plan, path)
  assert.equal(plan.quoteDay, day(new Date()), 'Saved plan is not from today')
  const receipts = []
  for (const entry of plan.reallocations) {
    // Recheck cohort, ledger and quotes under the user lock, then commit once.
    // There is deliberately no automatic retry of a write with unknown outcome.
    const result = await query(
      db.rpc('reallocate_seeded_portfolio', args(plan, entry, false))
    )
    assert.equal(result.status, 'REALLOCATED', `${entry.userId}: stop, inspect`)
    assert.equal(cents(result.spent), entry.spent)
    assert.equal(cents(result.balance_after), entry.remainder)
    receipts.push({ userId: entry.userId, ...result })
    save(`${path}.receipts.json`, receipts)
    if (receipts.length % 25 === 0)
      console.log(
        `Reallocated ${receipts.length}/${plan.reallocations.length} users`
      )
  }
  await verify(plan, path)
}
main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})

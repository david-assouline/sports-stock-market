import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'
import { config, parse } from 'dotenv'
config({ path: '.env.local', quiet: true })
const env = parse(readFileSync('.env.maestro.local'))
const client = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
)
const id = env.MAESTRO_E2E_USER_ID
assert.ok(id && /^sporty-e2e[+.-]/.test(env.MAESTRO_E2E_EMAIL))
const { data: auth, error: authError } = await client.auth.admin.getUserById(id)
if (authError) throw authError
assert.equal(auth.user.email, env.MAESTRO_E2E_EMAIL)
assert.equal(auth.user.app_metadata.test_account, 'native_e2e')
const { data: profile, error: profileError } = await client
  .from('users')
  .select('id,username,balance,onboarded_at,has_completed_first_trade')
  .eq('id', id)
  .single()
if (profileError) throw profileError
assert.equal(profile.username, env.MAESTRO_E2E_USERNAME)
assert.ok(profile.onboarded_at)
const { data: holdings, error: holdingError } = await client
  .from('holdings')
  .select('id,team_id,quantity,total_cost')
  .eq('user_id', id)
if (holdingError) throw holdingError
const transactions = []
for (let offset = 0; ; offset += 1000) {
  const { data, error } = await client
    .from('transactions')
    .select('id,team_id,type,quantity,price_per_share,amount,created_at')
    .eq('user_id', id)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
    .range(offset, offset + 999)
  if (error) throw error
  transactions.push(...data)
  if (data.length < 1000) break
}
const snapshot = { profile, holdings, transactions }
const path = 'maestro-results/dedicated-account-baseline.json'
if (process.argv.includes('--baseline')) {
  assert.ok(!holdings.some((h) => h.team_id === env.MAESTRO_E2E_TEAM_ID))
  writeFileSync(path, JSON.stringify(snapshot, null, 2) + '\n', { mode: 0o600 })
  console.log(
    'Dedicated identity confirmed; empty fixture holding and ledger baseline recorded'
  )
} else if (process.argv.includes('--after-trade')) {
  const baseline = JSON.parse(readFileSync(path, 'utf8'))
  assert.equal(
    baseline.profile.id,
    id,
    'Baseline belongs to this dedicated account'
  )
  const previous = new Set(baseline.transactions.map((t) => t.id))
  const trades = transactions.filter(
    (t) =>
      !previous.has(t.id) &&
      t.team_id === env.MAESTRO_E2E_TEAM_ID &&
      ['BUY', 'SELL'].includes(t.type)
  )
  assert.equal(trades.length, 2, 'Exactly one new BUY and one new SELL')
  assert.equal(trades.filter((t) => t.type === 'BUY').length, 1)
  assert.equal(trades.filter((t) => t.type === 'SELL').length, 1)
  assert.ok(trades.every((t) => Number(t.quantity) === 1))
  assert.ok(!holdings.some((h) => h.team_id === env.MAESTRO_E2E_TEAM_ID))
  assert.equal(profile.has_completed_first_trade, true)
  const allNew = transactions.filter((t) => !previous.has(t.id))
  const expected =
    Number(baseline.profile.balance) +
    allNew.reduce((s, t) => s + Number(t.amount), 0)
  assert.ok(
    Math.abs(Number(profile.balance) - expected) < 0.011,
    'Balance reconciles to new ledger'
  )
  writeFileSync(
    'maestro-results/dedicated-account-after-trade.json',
    JSON.stringify(snapshot, null, 2) + '\n',
    { mode: 0o600 }
  )
  console.log(
    JSON.stringify({
      verified:
        'one-share round trip, two trades, no remaining holding, durable first-trade flag and balance/ledger reconciliation',
      balance: profile.balance,
      tradeCount: trades.length,
    })
  )
} else {
  console.log(
    JSON.stringify({
      username: profile.username,
      balance: profile.balance,
      holdingCount: holdings.length,
      transactionCount: transactions.length,
      firstTrade: profile.has_completed_first_trade,
    })
  )
}

import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { config } from 'dotenv'

config({ path: '.env.local', quiet: true })
if (!process.argv.includes('--execute')) {
  console.log(
    'Dry run: --execute verifies daily gifts on dedicated hosted QA accounts only.'
  )
  process.exit(0)
}
const options = { auth: { persistSession: false, autoRefreshToken: false } }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const service = process.env.SUPABASE_SERVICE_ROLE_KEY
assert.ok(url && key && service, 'Hosted Supabase configuration is required')
const admin = createClient(url, service, options)
mkdirSync('maestro-results', { recursive: true })

async function query(builder) {
  const { data, error } = await builder
  if (error) throw error
  return data
}
async function rows(table, id) {
  const result = []
  for (let offset = 0; ; offset += 1000) {
    const data = await query(
      admin
        .from(table)
        .select('*')
        .eq('user_id', id)
        .order('id')
        .range(offset, offset + 999)
    )
    result.push(...data)
    if (data.length < 1000) return result
  }
}
async function profile(id) {
  return query(
    admin
      .from('users')
      .select('balance,deposits,last_trade_at,has_completed_first_trade')
      .eq('id', id)
      .single()
  )
}
async function fixture(name, merge) {
  const path = `maestro-results/.daily-share-${name}-credentials.json`
  let saved = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null
  const email = `sporty-e2e+daily-share-${name}@sportystocks.com`
  const existing = await query(
    admin.from('users').select('id').eq('email', email).maybeSingle()
  )
  if (existing) {
    assert.ok(
      saved,
      'Never reset an existing fixture without saved credentials'
    )
    const auth = await query(admin.auth.admin.getUserById(existing.id))
    assert.equal(auth.user.app_metadata.test_account, 'native_e2e')
    assert.equal(auth.user.email, email)
    assert.equal(saved.id, existing.id)
  } else {
    assert.equal(
      saved,
      null,
      'Interrupted provisioning requires manual inspection'
    )
    saved = { email, password: randomBytes(24).toString('base64url') }
    writeFileSync(path, JSON.stringify(saved), { mode: 0o600 })
    const auth = await query(
      admin.auth.admin.createUser({
        ...saved,
        email_confirm: true,
        app_metadata: { test_account: 'native_e2e' },
      })
    )
    saved.id = auth.user.id
    writeFileSync(path, JSON.stringify(saved), { mode: 0o600 })
  }
  const player = createClient(url, key, options)
  await query(
    player.auth.signInWithPassword({
      email: saved.email,
      password: saved.password,
    })
  )
  const account = await query(player.rpc('get_account_profile'))
  if (!account.onboarded_at)
    await query(
      player.rpc('update_player_account', {
        p_username: `daily_share_${name}`,
        p_avatar_key: 'star',
      })
    )
  const oldRewards = await rows('game_rewards', saved.id)
  if (merge && oldRewards.length === 0) {
    const market = await query(player.rpc('get_market'))
    const eligible = market.filter(
      (t) => !t.is_locked && Number(t.price) >= 3 && Number(t.price) <= 7
    )
    assert.ok(
      eligible.length > 0,
      'At least one eligible team is needed for merge coverage'
    )
    // Standard trades seed existing positions; no direct database edits or resets.
    for (const team of eligible)
      await query(
        player.rpc('execute_buy', { p_team_id: team.id, p_quantity: 1 })
      )
  }
  const before = {
    profile: await profile(saved.id),
    holdings: await rows('holdings', saved.id),
    rewards: await rows('game_rewards', saved.id),
    transactions: await rows('transactions', saved.id),
  }
  const calls = await Promise.all(
    Array.from({ length: 6 }, () =>
      query(
        player.rpc('sync_game_layer', {
          p_timezone: 'America/Toronto',
          p_record_open: true,
        })
      )
    )
  )
  const day = calls[0].day
  assert.ok(calls.every((state) => state.day === day))
  const after = {
    profile: await profile(saved.id),
    holdings: await rows('holdings', saved.id),
    rewards: await rows('game_rewards', saved.id),
    transactions: await rows('transactions', saved.id),
  }
  const daily = after.rewards.filter((reward) => reward.key === `daily:${day}`)
  assert.equal(daily.length, 1, 'Concurrent opens must grant once')
  const gift = daily[0]
  assert.equal(gift.kind, 'daily')
  assert.equal(gift.amount, 0)
  assert.equal(gift.share.quantity, 1)
  assert.ok(gift.share.value >= 3 && gift.share.value <= 7)
  assert.equal(Number(gift.share_value), gift.share.value)
  const tx = after.transactions.find((t) => t.id === gift.transaction_id)
  assert.equal(tx.type, 'BONUS')
  assert.equal(tx.amount, 0)
  assert.equal(tx.quantity, 1)
  assert.equal(tx.price_per_share, gift.share.value)
  assert.equal(tx.team_id, gift.share.teamId)
  const isNew = !before.rewards.some((r) => r.id === gift.id)
  if (isNew) {
    const previous = before.holdings.find((h) => h.team_id === tx.team_id)
    const holding = after.holdings.find((h) => h.team_id === tx.team_id)
    assert.equal(holding.quantity, (previous?.quantity ?? 0) + 1)
    assert.equal(
      holding.total_cost,
      Number(((previous?.total_cost ?? 0) + tx.price_per_share).toFixed(2))
    )
    assert.equal(
      holding.average_cost,
      Number((holding.total_cost / holding.quantity).toFixed(2))
    )
    if (merge) assert.ok(previous, 'Gift must merge into an existing position')
    const newCoinRewards = after.rewards
      .filter((r) => !before.rewards.some((b) => b.id === r.id))
      .reduce((sum, r) => sum + r.amount, 0)
    assert.equal(
      after.profile.balance,
      before.profile.balance + newCoinRewards,
      'Gift cannot debit or credit coins'
    )
    assert.equal(tx.balance_after, before.profile.balance)
  } else {
    assert.deepEqual(
      after.holdings,
      before.holdings,
      'Same-day replay cannot change positions'
    )
    assert.deepEqual(
      after.transactions,
      before.transactions,
      'Same-day replay cannot create ledger entries'
    )
  }
  assert.equal(after.profile.deposits, before.profile.deposits)
  assert.equal(after.profile.last_trade_at, before.profile.last_trade_at)
  assert.equal(
    after.profile.has_completed_first_trade,
    before.profile.has_completed_first_trade
  )
  assert.equal(
    after.transactions.filter((t) => ['BUY', 'SELL'].includes(t.type)).length,
    before.transactions.filter((t) => ['BUY', 'SELL'].includes(t.type)).length
  )
  const expectedEarned = after.rewards.reduce(
    (sum, r) => sum + r.amount + (Number(r.share_value) || 0),
    0
  )
  const state = await query(player.rpc('get_game_layer'))
  assert.equal(state.earned, Number(expectedEarned.toFixed(2)))
  const event = state.events.find((e) => e.id === gift.id)
  if (gift.seen_at === null) {
    assert.deepEqual(
      event?.share,
      gift.share,
      'Unseen reveal must retain the exact award snapshot'
    )
  } else {
    assert.equal(event, undefined, 'Acknowledged reveals must not replay')
  }
  if (!merge) {
    assert.equal(state.challenges.find((c) => c.key === 'trade').progress, 0)
    assert.equal(
      state.badges.find((b) => b.key === 'first-trade').earned_at,
      null
    )
    assert.equal(after.profile.has_completed_first_trade, false)
  }
  const repeated = await query(
    player.rpc('sync_game_layer', {
      p_timezone: 'Pacific/Kiritimati',
      p_record_open: true,
    })
  )
  assert.equal(
    repeated.day,
    day,
    'Changing device timezone cannot replay the daily reward'
  )
  assert.deepEqual(await rows('holdings', saved.id), after.holdings)
  assert.deepEqual(await rows('transactions', saved.id), after.transactions)
  const other = await query(
    player.rpc('sync_game_layer', {
      p_timezone: 'America/Toronto',
      p_record_open: false,
    })
  )
  assert.equal(other.day, day)
  console.log(
    `${name}: ${isNew ? 'new gift' : 'same-day replay'}, six concurrent opens, cost basis, zero-coin BONUS, stable timezone, earned total and trade isolation passed`
  )
  return { player, saved, gift }
}
const fresh = await fixture('new', false)
const merge = await fixture('merge', true)
// Private reward rows/events cannot leak across QA identities.
const privateRows = await query(
  merge.player.from('game_rewards').select('id').eq('user_id', fresh.saved.id)
)
assert.deepEqual(privateRows, [])
const { error: forbidden } = await fresh.player.rpc('award_daily_share', {
  p_user: fresh.saved.id,
  p_day: '2099-01-01',
})
assert.ok(forbidden, 'Internal helper must not be client-callable')
const anonymous = createClient(url, key, options)
const { error: anonymousError } = await anonymous.rpc('sync_game_layer', {
  p_record_open: true,
})
assert.ok(anonymousError, 'Anonymous callers cannot earn gifts')
console.log(
  'Reward RLS, internal helper permissions and anonymous denial passed. Unseen QA reveals retained for native verification.'
)
// An already-recorded coin reward must survive deployment without a second gift.
if (existsSync('.env.maestro.local')) {
  const { parse } = await import('dotenv')
  const original = parse(readFileSync('.env.maestro.local'))
  if (original.MAESTRO_E2E_USER_ID && original.MAESTRO_E2E_PASSWORD) {
    const identity = await query(
      admin.auth.admin.getUserById(original.MAESTRO_E2E_USER_ID)
    )
    assert.equal(identity.user.app_metadata.test_account, 'native_e2e')
    assert.equal(identity.user.email, original.MAESTRO_E2E_EMAIL)
    const player = createClient(url, key, options)
    await query(
      player.auth.signInWithPassword({
        email: original.MAESTRO_E2E_EMAIL,
        password: original.MAESTRO_E2E_PASSWORD,
      })
    )
    const state = await query(player.rpc('get_game_layer'))
    const before = await rows('game_rewards', original.MAESTRO_E2E_USER_ID)
    const previous = before.find((r) => r.key === `daily:${state?.day}`)
    if (
      state?.opened_today &&
      previous?.amount === 5 &&
      previous.share === null
    ) {
      const holdings = await rows('holdings', original.MAESTRO_E2E_USER_ID)
      await query(
        player.rpc('sync_game_layer', {
          p_timezone: state.timezone,
          p_record_open: true,
        })
      )
      const after = await rows('game_rewards', original.MAESTRO_E2E_USER_ID)
      assert.deepEqual(
        after.filter((r) => r.key === previous.key),
        [previous]
      )
      assert.deepEqual(
        await rows('holdings', original.MAESTRO_E2E_USER_ID),
        holdings
      )
      console.log(
        'Existing five-coin daily reward retained; deployment does not replay today as a share.'
      )
    } else {
      console.log(
        'Original native QA has no eligible pre-migration coin day; continuity check skipped without writes.'
      )
    }
  }
}

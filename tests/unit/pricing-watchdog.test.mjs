import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadService } from './helpers/module.mjs'

const NOW = new Date('2026-10-27T18:00:00Z')
const hoursAgo = (h) => new Date(NOW.getTime() - h * 60 * 60 * 1000)
const OUT = 'Out of the championship race.'

const team = (id, sport = 'MLB', out = false) => ({
  id,
  sport,
  is_locked: out,
  lock_reason: out ? OUT : null,
})
const price = (team_id, h) => ({
  team_id,
  last_updated: hoursAgo(h).toISOString(),
})
const closedFor = (runs, since = hoursAgo(8)) => ({
  sport: 'MLB',
  status: 'market_closed',
  consecutive_failures: runs,
  first_failed_at: since.toISOString(),
})

// Baseball during the World Series: two teams listed, the rest retired weeks ago.
function baseball({ listedAgeHours = 1, ...rest } = {}) {
  return {
    activeSports: ['MLB'],
    teams: [team('mil'), team('tb'), team('lad', 'MLB', true)],
    prices: [
      price('mil', listedAgeHours),
      price('tb', listedAgeHours),
      price('lad', 24 * 12),
    ],
    health: [],
    payouts: [],
    ...rest,
  }
}

function watchdog(tables = {}, { env, readError } = {}) {
  let clients = 0
  const client = {
    from(table) {
      const query = {
        select: () => query,
        in: () => query,
        then(resolve) {
          if (readError === table)
            return resolve({ data: null, error: { message: 'boom' } })
          return resolve({ data: tables[table] ?? [], error: null })
        },
      }
      return query
    },
  }
  const service = loadService(
    'src/lib/services/pricing-watchdog.ts',
    {
      '@supabase/supabase-js': {
        createClient: () => {
          clients++
          return client
        },
      },
      '@/lib/services/lock-reasons': { ELIMINATED_LOCK_REASON: OUT },
    },
    {
      Date,
      Map,
      Set,
      Promise,
      process: {
        env: env ?? {
          NEXT_PUBLIC_SUPABASE_URL: 'https://fixture.invalid',
          SUPABASE_SERVICE_ROLE_KEY: 'fixture',
        },
      },
    }
  )
  const plain = (value) => JSON.parse(JSON.stringify(value))
  return {
    findPricingIssues: (...args) => plain(service.findPricingIssues(...args)),
    getPricingIssues: async (...args) =>
      plain(await service.getPricingIssues(...args)),
    clients: () => clients,
  }
}

const kinds = (issues) => issues.map((i) => `${i.sport}:${i.kind}`)

test('fresh prices raise nothing, even with long-retired teams', () => {
  const { findPricingIssues } = watchdog()
  assert.deepEqual(findPricingIssues(baseball({ listedAgeHours: 11 }), NOW), [])
})

test('listed teams not repriced for 12 hours are stale', () => {
  const { findPricingIssues } = watchdog()
  const issues = findPricingIssues(baseball({ listedAgeHours: 13 }), NOW)
  assert.deepEqual(kinds(issues), ['MLB:stale'])
  assert.equal(issues[0].since, hoursAgo(13).toISOString())
  assert.match(issues[0].detail, /for 13 hours/)
})

test('one listed team updated recently keeps the sport fresh', () => {
  const { findPricingIssues } = watchdog()
  const snapshot = baseball()
  snapshot.prices[1] = price('tb', 30)
  assert.deepEqual(findPricingIssues(snapshot, NOW), [])
})

test('a run that stops partway flags the teams it left behind', () => {
  const { findPricingIssues } = watchdog()
  const ids = Array.from({ length: 30 }, (_, i) => `nba${i}`)
  const snapshot = {
    activeSports: ['NBA'],
    teams: ids.map((id) => team(id, 'NBA')),
    prices: ids.map((id, i) => price(id, i < 7 ? 14 : 1)),
    health: [],
    payouts: [],
  }
  const issues = findPricingIssues(snapshot, NOW)
  assert.deepEqual(kinds(issues), ['NBA:stale'])
  assert.match(issues[0].detail, /^7 of 30 listed teams/)
})

test('one or two lagging long shots are not flagged', () => {
  const { findPricingIssues } = watchdog()
  const ids = Array.from({ length: 30 }, (_, i) => `nba${i}`)
  const snapshot = {
    activeSports: ['NBA'],
    teams: ids.map((id) => team(id, 'NBA')),
    prices: ids.map((id, i) => price(id, i < 2 ? 40 : 1)),
    health: [],
    payouts: [],
  }
  assert.deepEqual(findPricingIssues(snapshot, NOW), [])
})

test('a listed team with no price at all counts as stale', () => {
  const { findPricingIssues } = watchdog()
  const issues = findPricingIssues(baseball({ prices: [price('lad', 1)] }), NOW)
  assert.deepEqual(kinds(issues), ['MLB:stale'])
  assert.equal(issues[0].since, null)
})

test('sports switched off in sport_settings are not checked', () => {
  const { findPricingIssues } = watchdog()
  const snapshot = baseball({ listedAgeHours: 48, activeSports: ['NFL'] })
  assert.deepEqual(findPricingIssues(snapshot, NOW), [])
})

test('a market closed on consecutive runs with no payout for the year asks for the payout', () => {
  const { findPricingIssues } = watchdog()
  const issues = findPricingIssues(
    baseball({
      listedAgeHours: 20,
      health: [closedFor(2)],
      payouts: [{ sport: 'MLB', season_year: 2025, status: 'COMPLETED' }],
    }),
    NOW
  )
  // Payout is the action, so stale is not raised alongside it.
  assert.deepEqual(kinds(issues), ['MLB:payout_due'])
  assert.match(issues[0].detail, /No 2026 season payout is recorded/)
  assert.equal(issues[0].since, hoursAgo(8).toISOString())
})

test('one closed run is not yet a gone market', () => {
  const { findPricingIssues } = watchdog()
  const issues = findPricingIssues(baseball({ health: [closedFor(1)] }), NOW)
  assert.deepEqual(issues, [])
})

test('every team out of the race also means the market has gone', () => {
  const { findPricingIssues } = watchdog()
  const issues = findPricingIssues(
    {
      activeSports: ['MLB'],
      teams: [team('mil', 'MLB', true), team('tb', 'MLB', true)],
      prices: [price('mil', 30), price('tb', 6)],
      health: [],
      payouts: [],
    },
    NOW
  )
  assert.deepEqual(kinds(issues), ['MLB:payout_due'])
  assert.equal(issues[0].since, hoursAgo(6).toISOString())
})

test('a failed or stuck payout still counts as due, with the right instruction', () => {
  const { findPricingIssues } = watchdog()
  const failed = findPricingIssues(
    baseball({
      health: [closedFor(3)],
      payouts: [{ sport: 'MLB', season_year: 2026, status: 'FAILED' }],
    }),
    NOW
  )
  assert.match(failed[0].detail, /payout FAILED/)
  const stuck = findPricingIssues(
    baseball({
      health: [closedFor(3)],
      payouts: [{ sport: 'MLB', season_year: 2026, status: 'PENDING' }],
    }),
    NOW
  )
  assert.match(stuck[0].detail, /stuck PENDING/)
})

test('once paid out, a closed market only reports stale prices, with how to silence it', () => {
  const { findPricingIssues } = watchdog()
  const paid = { sport: 'MLB', season_year: 2026, status: 'COMPLETED' }
  assert.deepEqual(
    findPricingIssues(
      baseball({ health: [closedFor(2)], payouts: [paid] }),
      NOW
    ),
    []
  )
  const issues = findPricingIssues(
    baseball({ listedAgeHours: 30, health: [closedFor(8)], payouts: [paid] }),
    NOW
  )
  assert.deepEqual(kinds(issues), ['MLB:stale'])
  assert.match(issues[0].detail, /paid out/)
  assert.match(issues[0].detail, /sport_settings/)
})

const tablesFor = (snapshot) => ({
  sport_settings: [
    { sport: 'MLB', is_active: true },
    { sport: 'NFL', is_active: false },
  ],
  // Football is switched off and stale; it must not be reported.
  teams: [...snapshot.teams, team('buf', 'NFL')],
  team_prices: [...snapshot.prices, price('buf', 24 * 30)],
  pricing_sport_health: snapshot.health,
  season_payouts: snapshot.payouts,
})

test('the check reads only active sports from the database', async () => {
  const w = watchdog(
    tablesFor(baseball({ health: [closedFor(2)], listedAgeHours: 30 }))
  )
  const issues = await w.getPricingIssues(NOW)
  assert.deepEqual(kinds(issues), ['MLB:payout_due'])
})

test('the check needs the service role and throws on a failed read', async () => {
  const unconfigured = watchdog({}, { env: {} })
  await assert.rejects(unconfigured.getPricingIssues(NOW), /service role/)
  assert.equal(unconfigured.clients(), 0)

  const broken = watchdog(tablesFor(baseball()), { readError: 'team_prices' })
  await assert.rejects(
    broken.getPricingIssues(NOW),
    /team_prices read failed: boom/
  )
})

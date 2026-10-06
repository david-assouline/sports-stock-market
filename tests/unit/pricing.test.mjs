import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadService } from './helpers/module.mjs'

function harness({
  payload,
  status = 200,
  missingTeam,
  env,
  sports,
  failWrite,
  failRead,
} = {}) {
  const writes = []
  const requests = []
  const client = {
    from(table) {
      const filters = {}
      let action = 'read'
      return {
        select() {
          return this
        },
        eq(key, value) {
          filters[key] = value
          return this
        },
        async single() {
          if (table === failRead)
            return {
              data: null,
              error: { code: '42501', message: 'Read denied' },
            }
          return {
            data:
              table === 'teams'
                ? filters.full_name === missingTeam
                  ? null
                  : { id: filters.full_name }
                : filters.team_id === 'Favourite'
                  ? {
                      team_id: 'Favourite',
                      current_price: 30,
                      championship_win_probability: 0.3,
                      last_updated: '2026-01-01T00:00:00Z',
                    }
                  : null,
            error:
              table === 'team_prices' && filters.team_id !== 'Favourite'
                ? { code: 'PGRST116', message: 'No price row' }
                : null,
          }
        },
        insert(record) {
          writes.push({ table, action: 'insert', record })
          return Promise.resolve({
            error:
              failWrite === `${table}:insert`
                ? { message: 'Write denied' }
                : null,
          })
        },
        update(record) {
          action = 'update'
          writes.push({ table, action: 'update', record })
          return this
        },
        then(resolve, reject) {
          return Promise.resolve({
            error:
              failWrite === `${table}:${action}`
                ? { message: 'Write denied' }
                : null,
          }).then(resolve, reject)
        },
      }
    },
  }
  const service = loadService(
    'src/lib/services/team-pricing.ts',
    {
      '@supabase/supabase-js': { createClient: () => client },
      '@/lib/config/sports': {
        getActiveSportConfigs: () =>
          sports ?? [
            {
              sport: 'NFL',
              championship_payout: 100,
              house_edge: 0.95,
              oddsApiUrl: 'https://fixture.invalid/__KEY__',
            },
          ],
        getActiveOddsApiKey: () => 'fixture-key',
      },
      '@/lib/config/team-name-mapping': { normalizeTeamName: (name) => name },
    },
    {
      process: {
        env: env ?? {
          NEXT_PUBLIC_SUPABASE_URL: 'https://fixture.invalid',
          SUPABASE_SERVICE_ROLE_KEY: 'fixture',
        },
      },
      fetch: async (url) => {
        requests.push(url)
        return {
          ok: status === 200,
          status,
          json: async () =>
            payload ?? [
              {
                bookmakers: [
                  {
                    markets: [
                      {
                        outcomes: [
                          { name: 'Favourite', price: 2 },
                          { name: 'Underdog', price: 4 },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
        }
      },
    }
  )
  return { ...service, writes, requests }
}

test('pricing removes bookmaker margin and applies payout/edge with cent rounding', async () => {
  const h = harness()
  const result = await h.updateTeamPricingCron()
  assert.equal(result.updated, 2)
  assert.equal(result.success, true)
  assert.equal(result.errors.length, 0)
  const prices = h.writes.filter((w) => w.table === 'team_prices')
  assert.equal(prices[0].record.current_price, 63.33)
  assert.equal(prices[1].record.current_price, 31.67)
  assert.ok(
    Math.abs(
      prices.reduce(
        (sum, w) => sum + w.record.championship_win_probability,
        0
      ) - 1
    ) < 1e-10
  )
  assert.equal(
    prices[0].record.current_price + prices[1].record.current_price,
    95
  )
  const history = h.writes.find((w) => w.table === 'team_price_history')
  assert.equal(history.record.price, 30)
  assert.equal(history.record.timestamp, '2026-01-01T00:00:00Z')
  assert.equal(h.writes.indexOf(history) < h.writes.indexOf(prices[0]), true)
  assert.equal(h.requests[0], 'https://fixture.invalid/fixture-key')
})

test('unconfigured pricing never calls the odds service or writes prices', async () => {
  const h = harness({ env: {} })
  const result = await h.updateTeamPricingCron()
  assert.equal(result.success, false)
  assert.equal(result.updated, 0)
  assert.match(result.errors[0], /not configured/)
  assert.equal(h.requests.length, 0)
  assert.equal(h.writes.length, 0)
})

test('failed or incomplete odds responses leave existing prices untouched and report diagnostics', async () => {
  for (const fixture of [
    { status: 503 },
    { payload: [] },
    { payload: [{ bookmakers: [] }] },
    { payload: [{ bookmakers: [{ markets: [] }] }] },
  ]) {
    const h = harness(fixture)
    const result = await h.updateTeamPricingCron()
    assert.equal(result.updated, 0)
    assert.equal(result.success, false)
    assert.equal(result.errors.length, 1)
    assert.equal(h.writes.length, 0)
  }
})

test('an unmapped team reports its failure while other teams still update', async () => {
  const h = harness({ missingTeam: 'Favourite' })
  const result = await h.updateTeamPricingCron()
  assert.equal(result.updated, 1)
  assert.equal(result.success, false)
  assert.equal(result.errors.length, 1)
  assert.match(result.errors[0], /Team not found/)
  assert.equal(h.writes.length, 1)
  assert.equal(h.writes[0].record.team_id, 'Underdog')
})

test('failed history, update and insert writes are excluded from counts while the batch continues', async () => {
  for (const failWrite of [
    'team_price_history:insert',
    'team_prices:update',
    'team_prices:insert',
  ]) {
    const h = harness({ failWrite })
    const result = await h.updateTeamPricingCron()
    assert.equal(result.success, false)
    assert.equal(result.updated, 1, failWrite)
    assert.equal(result.errors.length, 1, failWrite)
    assert.match(result.errors[0], /Write denied/)
    assert.equal(h.requests.length, 1)
    if (failWrite === 'team_price_history:insert')
      assert.equal(
        h.writes.some((w) => w.action === 'update'),
        false
      )
    // Both teams are attempted even when the first team's write fails.
    assert.equal(
      h.writes.some((w) => w.table === 'team_prices' && w.action === 'insert'),
      true
    )
  }
})

test('team and price read failures do not cause accidental inserts or success counts', async () => {
  for (const failRead of ['teams', 'team_prices']) {
    const h = harness({ failRead })
    const result = await h.updateTeamPricingCron()
    assert.equal(result.success, false)
    assert.equal(result.updated, 0)
    assert.equal(result.errors.length, 2)
    assert.ok(result.errors.every((error) => error.includes('Read denied')))
    assert.equal(h.writes.length, 0)
  }
})

test('off-season configuration produces no odds requests', async () => {
  const h = harness({ sports: [] })
  assert.equal((await h.updateTeamPricingCron()).updated, 0)
  assert.equal(h.requests.length, 0)
  assert.equal(h.writes.length, 0)
})

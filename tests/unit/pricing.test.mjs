import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadService } from './helpers/module.mjs'

const lockReasons = loadService('src/lib/services/lock-reasons.ts')

const listed = (...names) => [
  { markets: [{ outcomes: names.map((name) => ({ name, price: 2 })) }] },
]

// Teams are priced concurrently, so find a team's price write by team rather
// than by write order.
const priceWrite = (h, id) =>
  h.writes.find(
    (w) =>
      w.table === 'team_prices' &&
      (w.record.team_id === id || w.filters?.team_id === id)
  )

function harness({
  payload,
  status = 200,
  missingTeam,
  env,
  sports,
  failWrite,
  failRead,
  teams,
  prices,
  keys,
} = {}) {
  const writes = []
  const requests = []
  const db = {
    teams: (
      teams ?? [
        { id: 'Favourite', is_locked: false, lock_reason: null },
        { id: 'Underdog', is_locked: false, lock_reason: null },
      ]
    )
      .filter((t) => t.id !== missingTeam)
      .map((t) => ({ full_name: t.id, ...t })),
    prices: prices ?? [
      {
        team_id: 'Favourite',
        current_price: 30,
        championship_win_probability: 0.3,
        last_updated: '2026-01-01T00:00:00Z',
      },
    ],
  }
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
        in(key, values) {
          filters[key] = values
          return this
        },
        async single() {
          if (table === failRead)
            return {
              data: null,
              error: { code: '42501', message: 'Read denied' },
            }
          const row =
            table === 'teams'
              ? db.teams.find((t) => t.full_name === filters.full_name)
              : db.prices.find((p) => p.team_id === filters.team_id)
          return {
            data: row ?? null,
            error:
              table === 'team_prices' && !row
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
          writes.push({ table, action: 'update', record, filters })
          return this
        },
        then(resolve, reject) {
          if (action === 'read' && table === failRead)
            return Promise.resolve({
              data: null,
              error: { code: '42501', message: 'Read denied' },
            }).then(resolve, reject)
          if (action === 'read')
            return Promise.resolve({
              data:
                table === 'teams'
                  ? db.teams
                  : db.prices.filter((p) =>
                      filters.team_id.includes(p.team_id)
                    ),
              error: null,
            }).then(resolve, reject)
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
        getOddsApiKeys: () => keys ?? ['fixture-key'],
        ODDS_API_KEY_RETRY_STATUSES: new Set([401, 429]),
      },
      '@/lib/config/team-name-mapping': { normalizeTeamName: (name) => name },
      '@/lib/services/lock-reasons': lockReasons,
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
        const code = typeof status === 'function' ? status(url) : status
        return {
          ok: code === 200,
          status: code,
          json: async () =>
            (typeof payload === 'function' ? payload(url) : payload) ?? [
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
  const prices = [priceWrite(h, 'Favourite'), priceWrite(h, 'Underdog')]
  // Odds × 100 ÷ 0.95: the house keeps 5%, so a whole sport costs about 105.
  assert.equal(prices[0].record.current_price, 70.18)
  assert.equal(prices[1].record.current_price, 35.09)
  assert.ok(
    Math.abs(
      prices.reduce(
        (sum, w) => sum + w.record.championship_win_probability,
        0
      ) - 1
    ) < 1e-10
  )
  assert.equal(
    Math.round(
      (prices[0].record.current_price + prices[1].record.current_price) * 100
    ) / 100,
    105.27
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

test('odds at or below 1.0 are rejected without skewing the other teams', async () => {
  const h = harness({
    payload: [
      {
        bookmakers: [
          {
            markets: [
              {
                outcomes: [
                  { name: 'Favourite', price: 2 },
                  { name: 'Underdog', price: 1 },
                ],
              },
            ],
          },
        ],
      },
    ],
  })
  const result = await h.updateTeamPricingCron()
  assert.equal(result.success, false)
  assert.match(result.errors[0], /Underdog: invalid odds 1/)
  assert.equal(priceWrite(h, 'Underdog'), undefined)
  assert.equal(priceWrite(h, 'Favourite').record.current_price, 105.26)
})

test('failed odds responses leave existing prices untouched and report the sport as failed', async () => {
  for (const fixture of [{ status: 503 }, { payload: { message: 'quota' } }]) {
    const h = harness(fixture)
    const result = await h.updateTeamPricingCron()
    assert.equal(result.updated, 0)
    assert.equal(result.success, false)
    assert.equal(result.errors.length, 1)
    assert.equal(h.writes.length, 0)
    assert.equal(result.sports.length, 1)
    assert.equal(result.sports[0].sport, 'NFL')
    assert.equal(result.sports[0].status, 'failed')
    assert.equal(result.sports[0].detail, result.errors[0])
  }
})

test('a spent or rejected key falls back to the other key', async () => {
  const h = harness({
    keys: ['spent', 'fresh'],
    status: (url) => (url.endsWith('/spent') ? 429 : 200),
  })
  const result = await h.updateTeamPricingCron()
  assert.deepEqual(h.requests, [
    'https://fixture.invalid/spent',
    'https://fixture.invalid/fresh',
  ])
  assert.equal(result.updated, 2)
  assert.equal(result.success, true)
})

test('when both keys are spent the sport fails without writes', async () => {
  const h = harness({ keys: ['a', 'b'], status: 401 })
  const result = await h.updateTeamPricingCron()
  assert.equal(h.requests.length, 2)
  assert.equal(result.sports[0].status, 'failed')
  assert.equal(h.writes.length, 0)
})

test('a server error does not burn the other key', async () => {
  const h = harness({ keys: ['a', 'b'], status: 503 })
  await h.updateTeamPricingCron()
  assert.equal(h.requests.length, 1)
})

test('a fully closed futures market keeps prices, retires nobody and is flagged, not thrown', async () => {
  for (const payload of [
    [],
    [{ bookmakers: [] }],
    [{ bookmakers: [{ key: 'fanduel', markets: [] }] }],
    [{ bookmakers: [{ key: 'fanduel', markets: [{ outcomes: [] }] }] }],
  ]) {
    const h = harness({ payload })
    const result = await h.updateTeamPricingCron()
    assert.equal(result.success, true, JSON.stringify(payload))
    assert.equal(result.updated, 0)
    assert.equal(result.errors.length, 0)
    // An empty list must never read as every team being knocked out.
    assert.equal(h.writes.length, 0)
    assert.equal(result.sports[0].status, 'market_closed')
    assert.equal(result.sports[0].detail, h.MARKET_CLOSED_DETAIL)
  }
})

test('one sport with a closed market does not throw away the rest of the run', async () => {
  const sport = (name) => ({
    sport: name,
    championship_payout: 100,
    house_edge: 0.95,
    oddsApiUrl: `https://fixture.invalid/${name}/__KEY__`,
  })
  const h = harness({
    sports: [sport('MLB'), sport('NFL')],
    payload: (url) => (url.includes('/MLB/') ? [] : undefined),
  })
  const result = await h.updateTeamPricingCron()
  assert.equal(result.success, true)
  assert.equal(h.requests.length, 2)
  assert.equal(
    result.sports.map((s) => `${s.sport}:${s.status}`).join(),
    'MLB:market_closed,NFL:ok'
  )
  assert.equal(result.updated, 2)
  assert.equal(h.writes.filter((w) => w.table === 'team_prices').length, 2)
})

test('an unmapped team reports its failure while other teams still update', async () => {
  const h = harness({ missingTeam: 'Favourite' })
  const result = await h.updateTeamPricingCron()
  assert.equal(result.updated, 1)
  assert.equal(result.success, false)
  assert.equal(result.errors.length, 2)
  assert.match(result.errors[0], /Team not found/)
  // A name with no team must not be read as every other team being out.
  assert.match(result.errors[1], /Eliminations skipped/)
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
    // The sport's teams and prices are read once, so one failure stops it.
    assert.equal(result.errors.length, 1)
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

test('a book that pulls the market hands pricing to the next book in preference order', async () => {
  const h = harness({
    payload: [
      {
        bookmakers: [
          { key: 'betrivers', ...listed('Favourite', 'Underdog')[0] },
          { key: 'fanduel', markets: [] },
          {
            key: 'draftkings',
            markets: [
              {
                outcomes: [
                  { name: 'Favourite', price: 1.25 },
                  { name: 'Underdog', price: 5 },
                ],
              },
            ],
          },
        ],
      },
    ],
  })
  const result = await h.updateTeamPricingCron()
  assert.equal(result.success, true)
  assert.deepEqual(
    ['Favourite', 'Underdog'].map(
      (id) => priceWrite(h, id).record.current_price
    ),
    [84.21, 21.05]
  )
})

test('FanDuel keeps pricing whenever it lists the market', async () => {
  const h = harness({
    payload: [
      {
        bookmakers: [
          { key: 'draftkings', ...listed('Favourite', 'Underdog')[0] },
          {
            key: 'fanduel',
            markets: [
              {
                outcomes: [
                  { name: 'Favourite', price: 1.25 },
                  { name: 'Underdog', price: 5 },
                ],
              },
            ],
          },
        ],
      },
    ],
  })
  await h.updateTeamPricingCron()
  assert.equal(priceWrite(h, 'Favourite').record.current_price, 84.21)
})

test('a preferred book listing only part of the field does not price it', async () => {
  // FanDuel alone would put the favourite at the full 95: its short list
  // normalizes to one team.
  const h = harness({
    payload: [
      {
        bookmakers: [
          { key: 'fanduel', ...listed('Favourite')[0] },
          { key: 'betmgm', ...listed('Favourite', 'Underdog')[0] },
        ],
      },
    ],
  })
  await h.updateTeamPricingCron()
  // BetMGM lists both at even odds, so they split the 95.
  assert.equal(priceWrite(h, 'Favourite').record.current_price, 52.63)
  assert.equal(priceWrite(h, 'Underdog').record.current_price, 52.63)
})

test('a team no book lists is priced at 0 and locked, keeping its last price in history', async () => {
  const h = harness({
    teams: [
      { id: 'Favourite', is_locked: false, lock_reason: null },
      { id: 'Underdog', is_locked: false, lock_reason: null },
      { id: 'Knocked out', is_locked: false, lock_reason: null },
    ],
    prices: [
      {
        team_id: 'Knocked out',
        current_price: 7.25,
        championship_win_probability: 0.0764,
        last_updated: '2026-10-15T08:01:38Z',
      },
    ],
  })
  const result = await h.updateTeamPricingCron()
  assert.equal(result.success, true)
  assert.equal(result.updated, 3)
  const out = h.writes.filter(
    (w) =>
      w.filters?.team_id === 'Knocked out' ||
      w.filters?.id === 'Knocked out' ||
      w.record.team_id === 'Knocked out'
  )
  assert.deepEqual(
    out.map((w) => `${w.table}:${w.action}`),
    ['team_price_history:insert', 'team_prices:update', 'teams:update']
  )
  assert.equal(out[0].record.price, 7.25)
  assert.equal(out[1].record.current_price, 0)
  assert.equal(out[1].record.championship_win_probability, 0)
  assert.equal(out[2].record.is_locked, true)
  assert.equal(out[2].record.lock_reason, h.ELIMINATED_LOCK_REASON)
  // The game-lock sweep only clears locks that have an expiry.
  assert.equal(out[2].record.locked_until, null)
})

test('a team only one book still lists is not treated as out', async () => {
  const h = harness({
    payload: [
      {
        bookmakers: [
          { key: 'fanduel', ...listed('Favourite')[0] },
          { key: 'betmgm', ...listed('Favourite', 'Underdog')[0] },
        ],
      },
    ],
  })
  await h.updateTeamPricingCron()
  assert.equal(
    h.writes.some((w) => w.table === 'teams'),
    false
  )
  assert.equal(
    h.writes.some(
      (w) => w.table === 'team_prices' && w.record.current_price === 0
    ),
    false
  )
})

test('an already retired team is left alone and a relisted one reopens', async () => {
  const retired = {
    is_locked: true,
    lock_reason: 'Out of the championship race.',
  }
  const h = harness({
    teams: [
      { id: 'Favourite', ...retired },
      { id: 'Underdog', is_locked: false, lock_reason: null },
      { id: 'Still out', ...retired },
      { id: 'Game day', is_locked: true, lock_reason: 'Game in progress' },
    ],
    prices: [
      {
        team_id: 'Favourite',
        current_price: 0,
        championship_win_probability: 0,
        last_updated: '2026-01-01T00:00:00Z',
      },
      {
        team_id: 'Still out',
        current_price: 0,
        championship_win_probability: 0,
        last_updated: '2026-01-01T00:00:00Z',
      },
    ],
    payload: [{ bookmakers: listed('Favourite', 'Underdog', 'Game day') }],
  })
  await h.updateTeamPricingCron()
  const lockWrites = h.writes.filter((w) => w.table === 'teams')
  // Records come from the sandboxed service, so compare plain copies.
  assert.deepEqual(JSON.parse(JSON.stringify(lockWrites)), [
    {
      table: 'teams',
      action: 'update',
      record: { is_locked: false, lock_reason: null, locked_until: null },
      filters: { id: 'Favourite' },
    },
  ])
  assert.equal(
    h.writes.some(
      (w) =>
        w.filters?.team_id === 'Still out' || w.record.team_id === 'Still out'
    ),
    false
  )
})

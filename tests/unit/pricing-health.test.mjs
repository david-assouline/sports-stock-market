import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadService } from './helpers/module.mjs'

const T0 = new Date('2026-10-20T00:00:00Z')
const hours = (h) => new Date(T0.getTime() + h * 60 * 60 * 1000)
const failed = (sport = 'MLB', detail = 'No bookmaker data available') => ({
  sport,
  status: 'failed',
  detail,
})
const closed = (sport = 'MLB') => ({
  sport,
  status: 'market_closed',
  detail: 'closed',
})
const ok = (sport = 'MLB') => ({ sport, status: 'ok', detail: null })

function healthService({
  rows = [],
  sendResult,
  env,
  readError,
  openSports,
} = {}) {
  const sent = []
  const upserts = []
  const closes = []
  let clients = 0
  const client = {
    from(table) {
      if (table === 'sport_settings') {
        // update(...).in('sport', list).is('trading_closed_at', null).select()
        const call = {}
        const chain = {
          update(record) {
            call.record = JSON.parse(JSON.stringify(record))
            return chain
          },
          in(_key, sports) {
            call.sports = [...sports]
            return chain
          },
          is(key, value) {
            call.onlyIf = [key, value]
            return chain
          },
          async select() {
            closes.push(call)
            const open = openSports ?? call.sports
            return {
              data: call.sports
                .filter((s) => open.includes(s))
                .map((sport) => ({ sport })),
              error: null,
            }
          },
        }
        return chain
      }
      assert.equal(table, 'pricing_sport_health')
      return {
        select() {
          return this
        },
        in() {
          return Promise.resolve({
            data: readError ? null : rows,
            error: readError ? { message: readError } : null,
          })
        },
        upsert(next, options) {
          upserts.push({ rows: JSON.parse(JSON.stringify(next)), options })
          return Promise.resolve({ error: null })
        },
      }
    },
  }
  const service = loadService(
    'src/lib/services/pricing-health.ts',
    {
      '@supabase/supabase-js': {
        createClient: () => {
          clients++
          return client
        },
      },
      '@/lib/email/resend': {
        sendPricingAlertEmail: async (payload) => {
          sent.push(JSON.parse(JSON.stringify(payload)))
          return sendResult ?? { success: true }
        },
      },
    },
    {
      Date,
      process: {
        env: env ?? {
          NEXT_PUBLIC_SUPABASE_URL: 'https://fixture.invalid',
          SUPABASE_SERVICE_ROLE_KEY: 'fixture',
        },
      },
    }
  )
  return { ...service, sent, upserts, closes, clients: () => clients }
}

// Run the plan the way the cron does: each run starts from the last rows.
function simulate(plan, runs) {
  let rows = []
  return runs.map(([at, result]) => {
    const step = plan(rows, [result], at)
    rows = JSON.parse(JSON.stringify(step.rows))
    return JSON.parse(JSON.stringify(step))
  })
}

test('a single failed run is recorded but does not alert', () => {
  const { planPricingHealth } = healthService()
  const [first] = simulate(planPricingHealth, [[T0, failed()]])
  assert.equal(first.alerts.length, 0)
  assert.equal(first.rows[0].status, 'failed')
  assert.equal(first.rows[0].consecutive_failures, 1)
  assert.equal(first.rows[0].first_failed_at, T0.toISOString())
})

test('a sport failing on consecutive runs alerts once, then at most daily', () => {
  const { planPricingHealth } = healthService()
  const steps = simulate(planPricingHealth, [
    [T0, failed()],
    [hours(4), failed()],
    [hours(8), failed()],
    [hours(24), failed()],
    [hours(28), failed()],
  ])
  assert.deepEqual(
    steps.map((s) => s.alerts.length),
    [0, 1, 0, 0, 1]
  )
  assert.equal(steps[1].alerts[0].consecutiveRuns, 2)
  assert.equal(steps[1].alerts[0].since, T0.toISOString())
  assert.equal(steps[1].alerts[0].detail, 'No bookmaker data available')
  assert.equal(steps[4].alerts[0].consecutiveRuns, 5)
})

test('a closed market counts toward the same streak and is named in the alert', () => {
  const { planPricingHealth } = healthService()
  const steps = simulate(planPricingHealth, [
    [T0, failed()],
    [hours(4), closed()],
  ])
  assert.equal(steps[1].alerts.length, 1)
  assert.equal(steps[1].alerts[0].status, 'market_closed')
})

test('one good run resets the streak; recovery is announced only after an alert', () => {
  const { planPricingHealth } = healthService()
  const blip = simulate(planPricingHealth, [
    [T0, failed()],
    [hours(4), ok()],
    [hours(8), failed()],
  ])
  assert.equal(blip[1].recovered.length, 0)
  assert.equal(blip[2].alerts.length, 0)
  assert.equal(blip[2].rows[0].consecutive_failures, 1)

  const outage = simulate(planPricingHealth, [
    [T0, failed()],
    [hours(4), failed()],
    [hours(8), ok()],
    [hours(12), ok()],
  ])
  assert.deepEqual(outage[2].recovered, ['MLB'])
  assert.equal(outage[2].rows[0].last_alerted_at, null)
  assert.equal(outage[3].recovered.length, 0)
})

test('sports are tracked independently', () => {
  const { planPricingHealth } = healthService()
  const first = planPricingHealth([], [failed('MLB'), ok('NFL')], T0)
  const second = planPricingHealth(
    first.rows,
    [failed('MLB'), failed('NFL')],
    hours(4)
  )
  assert.equal(second.alerts.length, 1)
  assert.equal(second.alerts[0].sport, 'MLB')
})

test('recording emails a due alert and stores when it went out', async () => {
  const h = healthService({
    rows: [
      {
        sport: 'MLB',
        status: 'failed',
        consecutive_failures: 1,
        first_failed_at: T0.toISOString(),
        last_detail: 'x',
        last_alerted_at: null,
      },
    ],
  })
  const outcome = await h.recordPricingHealth([failed(), ok('NFL')], hours(4))
  assert.equal(outcome.errors.length, 0)
  assert.deepEqual([...outcome.alerted], ['MLB'])
  assert.equal(h.sent.length, 1)
  assert.equal(h.sent[0].alerts[0].sport, 'MLB')
  assert.equal(h.upserts.length, 1)
  assert.equal(h.upserts[0].options.onConflict, 'sport')
  const mlb = h.upserts[0].rows.find((r) => r.sport === 'MLB')
  assert.equal(mlb.last_alerted_at, hours(4).toISOString())
  assert.equal(mlb.consecutive_failures, 2)
})

test('a failed alert email is reported and stays due for the next run', async () => {
  const h = healthService({
    rows: [
      {
        sport: 'MLB',
        status: 'failed',
        consecutive_failures: 1,
        first_failed_at: T0.toISOString(),
        last_detail: 'x',
        last_alerted_at: null,
      },
    ],
    sendResult: { success: false, error: 'Email service not configured' },
  })
  const outcome = await h.recordPricingHealth([failed()], hours(4))
  assert.equal(outcome.alerted.length, 0)
  assert.match(outcome.errors[0], /not sent: Email service not configured/)
  assert.equal(h.upserts[0].rows[0].last_alerted_at, null)
  assert.equal(h.upserts[0].rows[0].consecutive_failures, 2)
})

test('recording needs the service role and reports a read failure without emailing', async () => {
  const unconfigured = healthService({ env: {} })
  const a = await unconfigured.recordPricingHealth([failed()], T0)
  assert.match(a.errors[0], /service role/)
  assert.equal(unconfigured.clients(), 0)

  const broken = healthService({ readError: 'relation does not exist' })
  const b = await broken.recordPricingHealth([failed()], T0)
  assert.match(b.errors[0], /read failed: relation does not exist/)
  assert.equal(broken.sent.length, 0)
  assert.equal(broken.upserts.length, 0)
})

function route({ pricing, health }) {
  const recorded = []
  const service = loadService('src/app/api/cron/update-prices/route.ts', {
    'next/server': {
      NextResponse: {
        json: (body, init) => ({ body, status: init?.status ?? 200 }),
      },
    },
    '@/lib/cron-utils': {
      isValidCronRequest: () => true,
      createErrorResponse: () => ({ status: 500, body: { fatal: true } }),
      formatDuration: () => '0ms',
    },
    '@/lib/services/team-pricing': {
      updateTeamPricingCron: async () => pricing,
    },
    '@/lib/services/team-lock': {
      lockUpcomingTeams: async () => ({
        teamsLocked: 0,
        teamsUnlocked: 0,
        errors: [],
      }),
    },
    '@/lib/services/pricing-health': {
      recordPricingHealth: async (sports) => {
        recorded.push(sports)
        return health ?? { alerted: [], recovered: [], closed: [], errors: [] }
      },
    },
  })
  return { GET: service.GET, recorded }
}

test('the cron answers 500 when a sport fails, and records every sport', async () => {
  const pricing = {
    success: false,
    updated: 30,
    errors: [
      'Failed to update MLB pricing: Championship Odds API returned 503',
    ],
    sports: [failed('MLB'), ok('NFL')],
  }
  const r = route({ pricing })
  const res = await r.GET({})
  assert.equal(res.status, 500)
  assert.equal(res.body.success, false)
  assert.deepEqual([...res.body.pricing.failedSports], ['MLB'])
  assert.equal(r.recorded.length, 1)
  assert.equal(r.recorded[0], pricing.sports)
})

test('a closed market is reported without failing the run', async () => {
  const r = route({
    pricing: {
      success: true,
      updated: 32,
      errors: [],
      sports: [closed('MLB'), ok('NFL')],
    },
    health: { alerted: ['MLB'], recovered: [], closed: [], errors: [] },
  })
  const res = await r.GET({})
  assert.equal(res.status, 200)
  assert.equal(res.body.success, true)
  assert.deepEqual([...res.body.pricing.marketClosed], ['MLB'])
  assert.deepEqual([...res.body.alerts.sent], ['MLB'])
})

test('the cron answers 500 when alerting itself is broken', async () => {
  const r = route({
    pricing: { success: true, updated: 32, errors: [], sports: [ok('NFL')] },
    health: {
      alerted: [],
      recovered: [],
      closed: [],
      errors: ['Pricing health read failed: relation does not exist'],
    },
  })
  const res = await r.GET({})
  assert.equal(res.status, 500)
  assert.match(res.body.errors[0], /relation does not exist/)
})

test('switching a sport back on does not alert on its first failing run', () => {
  const { planPricingHealth } = healthService()
  // Baseball's last run, weeks ago, left a three-run streak behind.
  const stale = {
    sport: 'MLB',
    status: 'market_closed',
    consecutive_failures: 3,
    first_failed_at: hours(0).toISOString(),
    last_detail: 'closed',
    last_alerted_at: hours(4).toISOString(),
    updated_at: hours(8).toISOString(),
  }
  const plan = planPricingHealth([stale], [failed()], hours(24 * 21))
  assert.equal(plan.alerts.length, 0)
  assert.equal(plan.rows[0].consecutive_failures, 1)
  assert.equal(plan.rows[0].first_failed_at, hours(24 * 21).toISOString())
})

test('a streak from the run four hours ago still counts', () => {
  const { planPricingHealth } = healthService()
  const recent = {
    sport: 'MLB',
    status: 'failed',
    consecutive_failures: 1,
    first_failed_at: hours(0).toISOString(),
    last_detail: 'x',
    last_alerted_at: null,
    updated_at: hours(0).toISOString(),
  }
  const plan = planPricingHealth([recent], [failed()], hours(4))
  assert.equal(plan.rows[0].consecutive_failures, 2)
  assert.equal(plan.alerts.length, 1)
})

test('a market gone for two runs closes trading; one run or a plain failure does not', () => {
  const { planPricingHealth } = healthService()
  const once = planPricingHealth([], [closed()], hours(0))
  assert.deepEqual([...once.closeTrading], [])
  const twice = planPricingHealth(once.rows, [closed()], hours(4))
  assert.deepEqual([...twice.closeTrading], ['MLB'])
  assert.match(twice.alerts[0].detail, /Trading in this sport is closed/)
  // An API error says nothing about the season, so it never closes trading.
  const failing = planPricingHealth(
    planPricingHealth([], [failed()], hours(0)).rows,
    [failed()],
    hours(4)
  )
  assert.deepEqual([...failing.closeTrading], [])
})

test('recording closes only sports that are still open and reports them', async () => {
  const row = {
    sport: 'MLB',
    status: 'market_closed',
    consecutive_failures: 1,
    first_failed_at: hours(0).toISOString(),
    last_detail: 'closed',
    last_alerted_at: null,
    updated_at: hours(0).toISOString(),
  }
  const h = healthService({ rows: [row] })
  const result = await h.recordPricingHealth([closed()], hours(4))
  assert.deepEqual([...result.closed], ['MLB'])
  assert.equal(h.closes.length, 1)
  assert.deepEqual(h.closes[0].sports, ['MLB'])
  assert.deepEqual(h.closes[0].onlyIf, ['trading_closed_at', null])
  assert.equal(h.closes[0].record.trading_closed_at, hours(4).toISOString())

  // Already closed (say from /admin): nothing changes, nothing reported.
  const again = healthService({ rows: [row], openSports: [] })
  const second = await again.recordPricingHealth([closed()], hours(4))
  assert.deepEqual([...second.closed], [])
})

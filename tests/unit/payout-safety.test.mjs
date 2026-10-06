import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadService } from './helpers/module.mjs'

const options = { sport: 'NFL', championTeamId: 'champion', seasonYear: 2099 }

function harness({
  env,
  champion = { id: 'champion' },
  existing = null,
  holdings = [],
  readFailure,
  failTracking = false,
} = {}) {
  const writes = []
  const rpc = []
  const queries = []
  const client = {
    from(table) {
      const query = { table, action: 'read', filters: {}, start: 0, end: 999 }
      queries.push(query)
      return {
        select() {
          return this
        },
        eq(key, value) {
          query.filters[key] = value
          return this
        },
        lte(key, value) {
          query.filters[key] = value
          return this
        },
        order() {
          return this
        },
        range(start, end) {
          query.start = start
          query.end = end
          return this
        },
        insert(record) {
          query.action = 'insert'
          query.record = record
          writes.push(query)
          return this
        },
        update(record) {
          query.action = 'update'
          query.record = record
          writes.push(query)
          return this
        },
        async maybeSingle() {
          return { data: table === 'teams' ? champion : existing, error: null }
        },
        async single() {
          return { data: { id: 'run-1' }, error: null }
        },
        then(resolve, reject) {
          const error =
            table === readFailure ||
            (failTracking && query.record?.status === 'FAILED')
              ? { message: 'Fixture database unavailable' }
              : null
          return Promise.resolve({
            data:
              table === 'holdings'
                ? holdings.slice(query.start, query.end + 1)
                : [],
            error,
          }).then(resolve, reject)
        },
      }
    },
    async rpc(name, args) {
      rpc.push({ name, args: structuredClone(args) })
      return { error: null }
    },
  }
  const service = loadService(
    'src/lib/services/season-payout.ts',
    {
      '@supabase/supabase-js': { createClient: () => client },
      '@/lib/cron-utils': { formatDuration: () => '0ms' },
    },
    {
      process: {
        env: env ?? {
          NEXT_PUBLIC_SUPABASE_URL: 'https://fixture.invalid',
          SUPABASE_SERVICE_ROLE_KEY: 'fixture',
        },
      },
    }
  )
  return { ...service, writes, rpc, queries }
}

test('payout refuses missing service credentials, wrong champion and malformed cutoff before claiming a run', async () => {
  for (const [fixture, opts, expected] of [
    [{ env: {} }, options, /configuration not found/],
    [{ champion: null }, options, /Champion team not found/],
    [{}, { ...options, purchasedBefore: 'not-a-date' }, /Invalid time value/],
  ]) {
    const h = harness(fixture)
    await assert.rejects(h.runSeasonPayout(opts), expected)
    assert.equal(h.writes.length, 0)
    assert.equal(h.rpc.length, 0)
  }
})

test('pending and completed payouts cannot be re-entered', async () => {
  for (const status of ['PENDING', 'COMPLETED']) {
    const h = harness({ existing: { id: 'earlier', status } })
    await assert.rejects(h.runSeasonPayout(options), /already/)
    assert.equal(h.writes.length, 0)
    assert.equal(h.rpc.length, 0)
  }
})

test('failed payout retry requires the identical champion, payout and cutoff', async () => {
  const existing = {
    id: 'earlier',
    status: 'FAILED',
    champion_team_id: 'champion',
    payout_per_share: 100,
    purchased_before: null,
  }
  for (const changed of [
    { championTeamId: 'other' },
    { payoutPerShare: 101 },
    { purchasedBefore: '2026-01-01T00:00:00Z' },
  ]) {
    const h = harness({ existing })
    await assert.rejects(
      h.runSeasonPayout({ ...options, ...changed }),
      /original champion, payout and cutoff/
    )
    assert.equal(h.writes.length, 0)
  }
})

test('late payout normalizes cutoff and sends it to both holdings query and atomic settlement', async () => {
  const h = harness({
    holdings: [
      { id: 'one', user_id: 'player' },
      { id: 'two', user_id: 'player' },
    ],
  })
  await h.runSeasonPayout({
    ...options,
    purchasedBefore: '2026-01-01T01:00:00+01:00',
  })
  const cutoff = '2026-01-01T00:00:00.000Z'
  assert.equal(h.writes[0].record.purchased_before, cutoff)
  assert.equal(
    h.queries.find((q) => q.table === 'holdings').filters.first_purchased_at,
    cutoff
  )
  assert.deepEqual(h.rpc, [
    {
      name: 'settle_season_player',
      args: {
        p_payout_id: 'run-1',
        p_user_id: 'player',
        p_purchased_before: cutoff,
      },
    },
  ])
})

test('empty season completes with zero totals and no settlement calls', async () => {
  const h = harness()
  const result = await h.runSeasonPayout(options)
  assert.equal(result.status, 'COMPLETED')
  assert.equal(result.totalUsersAffected, 0)
  assert.equal(result.totalWinnerUsers, 0)
  assert.equal(result.totalAmountPaid, 0)
  assert.equal(h.rpc.length, 0)
})

test('holdings read failure marks the claim failed before propagating the original error', async () => {
  const h = harness({ readFailure: 'holdings' })
  await assert.rejects(
    h.runSeasonPayout(options),
    /Fixture database unavailable/
  )
  assert.equal(h.writes.at(-1).record.status, 'FAILED')
  assert.equal(h.rpc.length, 0)
})

test('failure to persist interruption status requires manual inspection instead of unsafe retry', async () => {
  const h = harness({ readFailure: 'holdings', failTracking: true })
  await assert.rejects(
    h.runSeasonPayout(options),
    /Inspect the pending run before retrying/
  )
  assert.equal(h.rpc.length, 0)
})

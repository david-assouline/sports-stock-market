import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

const source = readFileSync(
  new URL('../src/lib/services/season-payout.ts', import.meta.url),
  'utf8'
)
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText
const options = { sport: 'NFL', championTeamId: 'champion', seasonYear: 2099 }

function harness(count, failedPlayer = null) {
  const state = {
    run: null,
    holdings: Array.from({ length: count }, (_, i) => ({
      id: String(i),
      user_id: `player-${i}`,
    })),
    ledger: [],
    rpcCalls: [],
    failedPlayer,
    failFinish: false,
  }
  class Query {
    constructor(table) {
      this.table = table
      this.action = 'read'
      this.filters = {}
      this.offset = 0
      this.end = 999
    }
    select() {
      return this
    }
    eq(key, value) {
      this.filters[key] = value
      return this
    }
    lte() {
      return this
    }
    is() {
      return this
    }
    order() {
      return this
    }
    range(offset, end) {
      this.offset = offset
      this.end = end
      return this
    }
    insert(values) {
      this.action = 'insert'
      this.values = values
      return this
    }
    update(values) {
      this.action = 'update'
      this.values = values
      return this
    }
    maybeSingle() {
      return Promise.resolve({
        data: this.table === 'teams' ? { id: 'champion' } : state.run,
        error: null,
      })
    }
    single() {
      if (this.action === 'insert') state.run = { ...this.values, id: 'payout' }
      else Object.assign(state.run, this.values)
      return Promise.resolve({ data: { id: state.run.id }, error: null })
    }
    then(resolve, reject) {
      if (this.table === 'season_payouts' && this.action === 'update') {
        if (state.failFinish && this.values.status === 'COMPLETED')
          return Promise.resolve({
            data: null,
            error: { message: 'Finish failed' },
          }).then(resolve, reject)
        Object.assign(state.run, this.values)
        return Promise.resolve({ data: null, error: null }).then(
          resolve,
          reject
        )
      }
      const rows = this.table === 'holdings' ? state.holdings : state.ledger
      return Promise.resolve({
        data: rows.slice(this.offset, this.end + 1),
        error: null,
      }).then(resolve, reject)
    }
  }
  const client = {
    from: (table) => new Query(table),
    rpc: async (name, args) => {
      assert.equal(name, 'settle_season_player')
      assert.equal(args.p_payout_id, 'payout')
      state.rpcCalls.push(args.p_user_id)
      if (args.p_user_id === state.failedPlayer)
        return { error: { message: 'Fixture failure' } }
      state.ledger.push({
        id: args.p_user_id,
        user_id: args.p_user_id,
        type: 'CHAMPIONSHIP',
        amount: 100,
      })
      state.holdings = state.holdings.filter(
        (h) => h.user_id !== args.p_user_id
      )
      return { error: null }
    },
  }
  const context = {
    exports: {},
    process: {
      env: {
        NEXT_PUBLIC_SUPABASE_URL: 'https://example.invalid',
        SUPABASE_SERVICE_ROLE_KEY: 'fixture',
      },
    },
    require: (name) => {
      if (name === '@supabase/supabase-js')
        return { createClient: () => client }
      if (name === '@/lib/cron-utils')
        return { formatDuration: () => 'fixture' }
      throw new Error(`Unexpected import ${name}`)
    },
  }
  vm.runInNewContext(code, context)
  return { state, run: context.exports.runSeasonPayout }
}

test('payout gathers all pages before retiring holdings and counts the full ledger', async () => {
  const { state, run } = harness(1001)
  const result = await run(options)
  assert.equal(result.status, 'COMPLETED')
  assert.equal(result.totalUsersAffected, 1001)
  assert.equal(result.totalWinnerUsers, 1001)
  assert.equal(result.totalAmountPaid, 100100)
  assert.equal(state.holdings.length, 0)
  await assert.rejects(run(options), /already completed/)
})

test('failed players retain positions; retry retains the run and earlier successes', async () => {
  const { state, run } = harness(3, 'player-1')
  const failed = await run(options)
  assert.equal(failed.status, 'FAILED')
  assert.equal(failed.totalUsersAffected, 2)
  assert.equal(state.holdings.length, 1)
  state.failedPlayer = null
  const retried = await run(options)
  assert.equal(retried.payoutId, failed.payoutId)
  assert.equal(retried.totalAmountPaid, 300)
  assert.equal(state.rpcCalls.filter((id) => id === 'player-0').length, 1)
})

test('retry rejects changed payout terms and final tracking failures do not report success', async () => {
  const { state, run } = harness(1, 'player-0')
  await run(options)
  await assert.rejects(
    run({ ...options, payoutPerShare: 200 }),
    /original champion/
  )
  state.failedPlayer = null
  state.failFinish = true
  await assert.rejects(run(options), /Finish failed/)
  assert.equal(state.run.status, 'FAILED')
  assert.equal(state.ledger.length, 1)
})

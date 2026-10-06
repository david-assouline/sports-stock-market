import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadService } from './helpers/module.mjs'

function harness({ quantity = 5, response, throwRpc, readData = true } = {}) {
  const calls = []
  const reads = []
  const client = {
    async rpc(name, args) {
      calls.push({ name, args: structuredClone(args) })
      if (throwRpc) throw new Error('Connection interrupted')
      return (
        response ?? {
          data: {
            transaction_id: 'tx-1',
            balance_after: '750.50',
            holding_quantity: quantity,
          },
          error: null,
        }
      )
    },
    from(table) {
      const filters = {}
      reads.push({ table, filters })
      return {
        select() {
          return this
        },
        eq(key, value) {
          filters[key] = value
          return this
        },
        async single() {
          return { data: readData ? { id: `${table}-1` } : null, error: null }
        },
      }
    },
  }
  const service = loadService('src/lib/supabase/repositories/trade.ts', {
    '@/lib/supabase/server': { createClient: async () => client },
  })
  return { ...service, calls, reads }
}

test('buy delegates execution to one atomic RPC and scopes returned holding to the player/team', async () => {
  const h = harness()
  const result = await h.executeBuyOrder('player', 'team', 3)
  assert.equal(result.success, true)
  assert.equal(result.balanceAfter, 750.5)
  assert.deepEqual(h.calls, [
    { name: 'execute_buy', args: { p_team_id: 'team', p_quantity: 3 } },
  ])
  assert.deepEqual(h.reads, [
    { table: 'transactions', filters: { id: 'tx-1' } },
    { table: 'holdings', filters: { user_id: 'player', team_id: 'team' } },
  ])
})

test('full sale succeeds without reading a holding that the database retired', async () => {
  const h = harness({ quantity: 0 })
  const result = await h.executeSellOrder('player', 'team', 5)
  assert.equal(result.success, true)
  assert.equal(result.holding, undefined)
  assert.equal(h.calls[0].name, 'execute_sell')
  assert.deepEqual(
    h.reads.map((r) => r.table),
    ['transactions']
  )
})

test('server rejections and absent RPC results perform no follow-up reads or retries', async () => {
  for (const response of [
    { data: null, error: { message: 'Not enough shares' } },
    { data: null, error: null },
  ]) {
    const h = harness({ response })
    const result = await h.executeSellOrder('player', 'team', 5)
    assert.equal(result.success, false)
    assert.match(result.error, /Not enough shares|Trade failed/)
    assert.equal(h.reads.length, 0)
    assert.equal(h.calls.length, 1)
  }
})

test('transport failure does not automatically submit a second order', async () => {
  const h = harness({ throwRpc: true })
  const result = await h.executeBuyOrder('player', 'team', 5)
  assert.equal(result.success, false)
  assert.match(result.error, /Connection interrupted/)
  assert.equal(h.calls.length, 1)
  assert.equal(h.reads.length, 0)
})

test('confirmed execution remains successful when optional display rows are absent', async () => {
  const h = harness({ readData: false })
  const result = await h.executeBuyOrder('player', 'team', 5)
  assert.equal(result.success, true)
  assert.equal(result.transaction, undefined)
  assert.equal(result.holding, undefined)
  assert.equal(result.balanceAfter, 750.5)
  assert.equal(h.calls.length, 1)
})

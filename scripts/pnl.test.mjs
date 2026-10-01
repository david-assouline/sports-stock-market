import assert from 'node:assert/strict'
import { test } from 'node:test'
import { unrealizedPnl } from '../packages/brand/src/pnl.ts'

test('open positions use remaining cost basis for gains and losses', () => {
  assert.deepEqual(unrealizedPnl(120, 100), { amount: 20, percent: 20 })
  assert.deepEqual(unrealizedPnl(80, 100), { amount: -20, percent: -20 })
  // After half a position is sold, only the remaining half's basis counts.
  assert.deepEqual(unrealizedPnl(60, 50), { amount: 10, percent: 20 })
})

test('flat, empty and zero-cost positions avoid misleading percentages', () => {
  assert.deepEqual(unrealizedPnl(100, 100), { amount: 0, percent: 0 })
  assert.deepEqual(unrealizedPnl(0, 0), { amount: 0, percent: null })
  assert.deepEqual(unrealizedPnl(10, 0), { amount: 10, percent: null })
  assert.equal(unrealizedPnl(207, 207.5).amount, -0.5)
  assert.equal(Object.is(unrealizedPnl(1, 1.001).amount, -0), false)
})

test('portfolio percent is weighted by total cost, not average position returns', () => {
  const positions = [
    { value: 120, cost: 100 },
    { value: 400, cost: 500 },
  ]
  const value = positions.reduce((sum, p) => sum + p.value, 0)
  const cost = positions.reduce((sum, p) => sum + p.cost, 0)
  const result = unrealizedPnl(value, cost)
  assert.equal(result.amount, -80)
  assert.ok(Math.abs((result.percent ?? 0) - (-80 / 600) * 100) < 1e-10)
})

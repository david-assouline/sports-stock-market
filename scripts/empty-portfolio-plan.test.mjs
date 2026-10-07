import test from 'node:test'
import assert from 'node:assert/strict'
import { planPortfolio } from './empty-portfolio-plan.mjs'

const pick = () => 0
const teams = (prices) => prices.map((cents, i) => ({ id: `team-${i}`, cents }))
test('random portfolio conserves balance and spends exactly when possible', () => {
  const market = teams([
    52, 60, 62, 74, 77, 96, 102, 110, 114, 118, 123, 147, 153, 189,
  ])
  for (const balance of [100000, 100500, 110000]) {
    const result = planPortfolio(balance, market)
    assert.equal(result.remainder, 0)
    assert.equal(result.spent, balance)
    assert.ok(result.positions.length >= 6)
    assert.equal(
      result.positions.reduce(
        (sum, p) => sum + p.quantity * Math.round(p.price * 100),
        0
      ),
      balance
    )
    assert.ok(
      result.positions.every(
        (p) => Number.isInteger(p.quantity) && p.quantity > 0
      )
    )
    assert.equal(
      new Set(result.positions.map((p) => p.team_id)).size,
      result.positions.length
    )
  }
})
test('uses global optimal solution if random prefix obstructs maximum spending', () => {
  assert.equal(planPortfolio(202, teams([100, 101]), pick).remainder, 0)
  assert.equal(planPortfolio(103, teams([60, 100]), pick).remainder, 3)
})
test('leaves only unavoidable whole-share remainder', () => {
  assert.equal(planPortfolio(100005, teams([60, 100]), pick).remainder, 5)
  assert.deepEqual(planPortfolio(49, teams([50]), pick), {
    positions: [],
    spent: 0,
    remainder: 49,
  })
  assert.deepEqual(planPortfolio(0, [], pick), {
    positions: [],
    spent: 0,
    remainder: 0,
  })
})
test('rejects invalid amounts, prices and duplicate teams', () => {
  assert.throws(() => planPortfolio(-1, teams([50])), /Balance/)
  assert.throws(() => planPortfolio(100, teams([49])), /Prices/)
  assert.throws(() => planPortfolio(100, teams([50.1])), /Prices/)
  assert.throws(
    () =>
      planPortfolio(100, [
        { id: 'x', cents: 50 },
        { id: 'x', cents: 60 },
      ]),
    /Duplicate/
  )
})
test('different random choices produce varied portfolios', () => {
  const market = teams([52, 60, 62, 74, 77, 96, 102, 110, 114, 118, 123, 147])
  assert.notDeepEqual(
    planPortfolio(100000, market, pick).positions,
    planPortfolio(100000, market, (max) => max - 1).positions
  )
})

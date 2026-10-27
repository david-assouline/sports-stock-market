import assert from 'node:assert/strict'
import test from 'node:test'
import {
  budgetOptions,
  defaultBudget,
  parsePortfolioOrder,
  showStarterPortfolio,
  teamsLeftOut,
} from '../apps/mobile/src/lib/portfolio-order'

test('starter card shows with 500+ coins and under 200 in teams', () => {
  assert.equal(showStarterPortfolio({ balance: 1000, holdingsValue: 0 }), true)
  assert.equal(
    showStarterPortfolio({ balance: 500, holdingsValue: 199.99 }),
    true
  )
  assert.equal(
    showStarterPortfolio({ balance: 499.99, holdingsValue: 0 }),
    false
  )
  assert.equal(
    showStarterPortfolio({ balance: 900, holdingsValue: 200 }),
    false
  )
  assert.equal(showStarterPortfolio({ balance: NaN, holdingsValue: 0 }), false)
  assert.equal(
    showStarterPortfolio({ balance: 900, holdingsValue: Infinity }),
    false
  )
})

test('budget options stop at the balance and end with All', () => {
  assert.deepEqual(
    budgetOptions(1000).map((o) => [o.label, o.amount]),
    [
      ['100', 100],
      ['250', 250],
      ['500', 500],
      ['All', 1000],
    ]
  )
  assert.deepEqual(
    budgetOptions(180.456).map((o) => [o.label, o.amount]),
    [
      ['100', 100],
      ['All', 180.45],
    ]
  )
  // A preset equal to the balance is the same order as All: show it once.
  assert.deepEqual(
    budgetOptions(250).map((o) => o.label),
    ['100', 'All']
  )
  assert.deepEqual(budgetOptions(0.5), [])
})

test('default budget is the preferred amount or the closest one below', () => {
  assert.equal(defaultBudget(1000, 500), 500)
  assert.equal(defaultBudget(320, 500), 320)
  assert.equal(defaultBudget(320, 250), 250)
  assert.equal(defaultBudget(60, 250), 60)
  assert.equal(defaultBudget(0, 250), 0)
})

test('order responses normalize numbers and count left-out teams', () => {
  const order = parsePortfolioOrder({
    status: 'PREVIEW',
    spent: '249.62',
    balance_after: '750.38',
    source_username: 'maya',
    source_team_count: 12,
    legs: [
      {
        team_id: 't1',
        full_name: 'Detroit Pistons',
        team_name: 'Pistons',
        ticker: 'DET',
        sport: 'NBA',
        color: '#C8102E',
        secondary_color: null,
        price: '3.38',
        quantity: 25,
        cost: '84.50',
      },
    ],
  })
  assert.equal(order.spent, 249.62)
  assert.equal(order.legs[0]?.cost, 84.5)
  assert.equal(order.isFirstTrade, false)
  assert.equal(teamsLeftOut(order), 11)
  assert.equal(
    teamsLeftOut(
      parsePortfolioOrder({ status: 'BOUGHT', legs: [], is_first_trade: true })
    ),
    0
  )
  assert.throws(() => parsePortfolioOrder({ status: 'NOPE' }))
})

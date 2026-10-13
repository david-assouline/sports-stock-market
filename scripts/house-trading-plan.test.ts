import assert from 'node:assert/strict'
import { randomInt } from 'node:crypto'
import test from 'node:test'
import {
  planHouseTrades,
  type HouseAccount,
} from '../src/lib/services/house-trading-plan'

const teams = [
  { id: 'cheap', priceCents: 50 },
  { id: 'mid', priceCents: 412 },
  { id: 'top', priceCents: 3313 },
  { id: 'longshot', priceCents: 30 },
]
const account = (
  id: string,
  balanceCents: number,
  holdings: HouseAccount['holdings'] = []
): HouseAccount => ({ id, balanceCents, holdings })

test('trades stay within balance, holdings, buy floor and size limit', () => {
  const accounts = [
    account('a', 100_000, [{ teamId: 'mid', quantity: 900 }]),
    account('b', 1_000, [{ teamId: 'longshot', quantity: 3 }]),
    account('c', 40),
  ]
  for (let run = 0; run < 2_000; run++) {
    for (const trade of planHouseTrades(accounts, teams, randomInt)) {
      const owner = accounts.find((a) => a.id === trade.userId)
      assert.ok(owner)
      assert.ok(trade.quantity >= 1 && trade.quantity <= 500)
      if (trade.side === 'sell') {
        const held = owner.holdings.find((h) => h.teamId === trade.teamId)
        assert.ok(held && trade.quantity <= held.quantity)
      } else {
        const team = teams.find((t) => t.id === trade.teamId)
        assert.ok(team && team.priceCents >= 50)
        assert.ok(trade.quantity * team.priceCents <= owner.balanceCents)
      }
    }
  }
})

test('pace varies and each account trades at most once per tick', () => {
  const accounts = Array.from({ length: 25 }, (_, i) =>
    account(`h${i}`, 100_000, [{ teamId: 'mid', quantity: 20 }])
  )
  const sizes = new Set<number>()
  for (let run = 0; run < 500; run++) {
    const trades = planHouseTrades(accounts, teams, randomInt)
    sizes.add(trades.length)
    assert.equal(new Set(trades.map((t) => t.userId)).size, trades.length)
  }
  assert.deepEqual([...sizes].sort(), [0, 1, 2, 3])
})

test('no accounts or no tradable teams means no trades', () => {
  assert.deepEqual(
    planHouseTrades([], teams, () => 1),
    []
  )
  assert.deepEqual(
    planHouseTrades([account('a', 100_000)], [], () => 1),
    []
  )
})

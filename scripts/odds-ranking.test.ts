import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  rankOdds,
  weeklyChange,
  weeklyMovers,
  type OddsRow,
} from '../src/app/odds/odds-ranking'

const row = (
  name: string,
  probability: number,
  weekAgo: number | null,
  extra: Partial<OddsRow> = {}
): OddsRow => ({
  id: name,
  name,
  abbreviation: name.slice(0, 3).toUpperCase(),
  color: '#000000',
  secondaryColor: null,
  price: probability * 95,
  probability,
  weekAgoProbability: weekAgo,
  out: false,
  ...extra,
})

test('teams rank by odds, ties by name, and teams out of the race go last', () => {
  const { inRace, out } = rankOdds([
    row('Bravo', 0.1, 0.1),
    row('Alpha', 0.1, 0.1),
    row('Charlie', 0.2, 0.2),
    row('Delta', 0, 0.01, { out: true, price: 0 }),
  ])
  assert.deepEqual(
    inRace.map((r) => r.name),
    ['Charlie', 'Alpha', 'Bravo']
  )
  assert.deepEqual(
    out.map((r) => r.name),
    ['Delta']
  )
})

test('weekly change is in percentage points and unknown without history', () => {
  assert.equal(weeklyChange(row('A', 0.12, 0.1))?.toFixed(1), '2.0')
  assert.equal(weeklyChange(row('A', 0.12, null)), null)
})

test('movers skip teams under 0.50 SC, flat moves and missing history', () => {
  const { risers, fallers } = weeklyMovers([
    row('Up big', 0.2, 0.1),
    row('Up small', 0.11, 0.1),
    row('Flat', 0.1004, 0.1),
    row('Cheap riser', 0.004, 0.001), // price 0.38 SC: under the floor
    row('Floor riser', 0.03, 0.01, { price: 0.5 }), // exactly 0.50 is eligible
    row('No history', 0.3, null),
    row('Down', 0.05, 0.08),
    row('Gone', 0, 0.05, { out: true, price: 0 }),
  ])
  assert.deepEqual(
    risers.map((m) => m.row.name),
    ['Up big', 'Floor riser', 'Up small']
  )
  assert.deepEqual(
    fallers.map((m) => m.row.name),
    ['Down']
  )
})

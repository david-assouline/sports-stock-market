import assert from 'node:assert/strict'
import test from 'node:test'
import { withCurrentValue } from '../apps/mobile/src/lib/chart-range'

const DAY = 86_400_000
const now = Date.UTC(2026, 10, 2, 12)

test('the line ends at the live value', () => {
  const rows = [
    { t: now - 2 * DAY, price: 1000 },
    { t: now - DAY, price: 1010 },
  ]
  assert.deepEqual(withCurrentValue(rows, 1025, 7, now), [
    ...rows,
    { t: now, price: 1025 },
  ])
})

test('a fresh last row already at the live value is not repeated', () => {
  const rows = [
    { t: now - DAY, price: 1000 },
    { t: now - 60_000, price: 1025 },
  ]
  assert.deepEqual(withCurrentValue(rows, 1025, 7, now), rows)
})

test('no rows draws a flat line across the range; loading draws nothing', () => {
  assert.deepEqual(withCurrentValue([], 5, 30, now), [
    { t: now - 30 * DAY, price: 5 },
    { t: now, price: 5 },
  ])
  assert.equal(withCurrentValue(undefined, 5, 30, now), null)
})

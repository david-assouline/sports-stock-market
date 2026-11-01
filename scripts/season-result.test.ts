import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  payoutMultiple,
  seasonLabel,
  seasonLow,
} from '../src/app/champions/season-result'

test('seasons that cross New Year name both years; baseball names one', () => {
  assert.equal(seasonLabel('NHL', 2026), '2025–26')
  assert.equal(seasonLabel('NFL', 2026), '2025–26')
  assert.equal(seasonLabel('MLB', 2026), '2026')
})

test('the season low is the cheapest day before the peak', () => {
  const low = seasonLow([
    { day: '2026-01-01', price: 3 },
    { day: '2026-03-01', price: 2.4 },
    { day: '2026-06-01', price: 60 },
    { day: '2026-06-10', price: 1.5 }, // after the peak: not the climb
  ])
  assert.deepEqual(low, { day: '2026-03-01', price: 2.4 })
  assert.equal(seasonLow([]), null)
})

test('zero prices never count as the low', () => {
  assert.deepEqual(
    seasonLow([
      { day: '2026-01-01', price: 0 },
      { day: '2026-01-02', price: 4 },
      { day: '2026-01-03', price: 9 },
    ]),
    { day: '2026-01-02', price: 4 }
  )
})

test('payout multiple', () => {
  assert.equal(payoutMultiple(2.5, 100), 40)
  assert.equal(payoutMultiple(0, 100), null)
})

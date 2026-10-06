import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildBreakdown,
  placeLabels,
} from '../../apps/mobile/src/lib/holdings-breakdown.ts'
import { smoothSeries } from '../../packages/brand/src/chart.ts'
import {
  canBuyAt,
  formatCoins,
  formatCoinsText,
  coinsLabel,
  formatPercent,
} from '../../packages/brand/src/coins.ts'

const holding = (value, i) => ({
  value,
  teamId: `team-${i}`,
  ticker: `T${i}`,
  color: '#000000',
  teamName: `Team ${i}`,
})

test('buy eligibility includes the minimum price and excludes eliminated/invalid prices', () => {
  for (const price of [0, -1, 0.499999, Number.NaN])
    assert.equal(canBuyAt(price), false)
  for (const price of [0.5, 0.500001, 100]) assert.equal(canBuyAt(price), true)
})

test('coin formatting preserves cents, negative signs and accessible currency labels', () => {
  assert.equal(formatCoins(1000), '1,000')
  assert.equal(formatCoins(12.345), '12.35')
  assert.equal(formatCoins(-1.25, { signed: true }), '−1.25')
  assert.equal(formatCoins(2, { signed: true, decimals: 2 }), '+2.00')
  assert.equal(formatCoins(0, { signed: true }), '0')
  assert.equal(formatCoinsText(12500, { compact: true }), '12.5K SC')
  assert.equal(coinsLabel(-12.5), 'minus 12.50 Sporty Coins')
})

test('percentage formatting removes negative zero and supports unsigned gains', () => {
  assert.equal(formatPercent(-0.001), '0.00%')
  assert.equal(formatPercent(2.125), '+2.13%')
  assert.equal(formatPercent(2.125, { signed: false }), '2.13%')
  assert.equal(formatPercent(-2), '−2.00%')
})

test('empty and retired holdings draw no slices', () => {
  assert.deepEqual(buildBreakdown([]), [])
  assert.deepEqual(buildBreakdown([holding(0, 0), holding(-3, 1)]), [])
})

test('equal positions round to exactly 100% without changing input order', () => {
  const input = [holding(1, 2), holding(1, 1), holding(1, 0)]
  const before = structuredClone(input)
  const slices = buildBreakdown(input)
  assert.deepEqual(
    slices.map((s) => s.pct),
    [34, 33, 33]
  )
  assert.equal(slices[0].start, 0)
  assert.equal(slices.at(-1).end, 360)
  assert.deepEqual(input, before)
})

test('two tiny positions fold into Other while a single tiny position remains named', () => {
  assert.deepEqual(
    buildBreakdown([97, 2, 1].map(holding)).map((s) => [s.key, s.value, s.pct]),
    [
      ['team-0', 97, 97],
      ['other', 3, 3],
    ]
  )
  assert.equal(buildBreakdown([99, 1].map(holding))[1].key, 'team-1')
})

test('large portfolios conserve value, percentages and angular span across the folded tail', () => {
  for (let size = 1; size <= 40; size++) {
    const values = Array.from({ length: size }, (_, i) => (i + 1) ** 2)
    const slices = buildBreakdown(values.map(holding))
    assert.equal(
      slices.reduce((n, s) => n + s.value, 0),
      values.reduce((a, b) => a + b, 0)
    )
    assert.equal(
      slices.reduce((n, s) => n + s.pct, 0),
      100
    )
    assert.ok(Math.abs(slices.at(-1).end - 360) < 1e-9)
    for (let i = 1; i < slices.length; i++)
      assert.equal(slices[i].start, slices[i - 1].end)
  }
})

test('ring labels remain within bounds, separated and outside the ring', () => {
  const labels = placeLabels(
    buildBreakdown([60, 12, 10, 8, 6, 4].map(holding)),
    {
      cx: 150,
      cy: 150,
      radius: 80,
      labelHeight: 20,
      height: 300,
    }
  )
  for (const label of labels) {
    assert.ok(label.y >= 10 && label.y <= 290)
    const dy = Math.max(0, Math.abs(label.y - 150) - 10)
    assert.ok((label.x - 150) ** 2 + dy ** 2 >= 86 ** 2 - 1e-9)
  }
  for (const side of ['left', 'right']) {
    const group = labels
      .filter((s) => s.side === side)
      .sort((a, b) => a.y - b.y)
    for (let i = 1; i < group.length; i++)
      assert.ok(group[i].y - group[i - 1].y >= 24 - 1e-9)
  }
})

test('chart smoothing preserves metadata and the executable final price without mutating prices', () => {
  const input = [3.28, 3.58, 3.28, 3.58, 3.28, 4.25].map((price, time) => ({
    price,
    time,
  }))
  const before = structuredClone(input)
  const output = smoothSeries(input)
  assert.deepEqual(input, before)
  assert.deepEqual(
    output.map((p) => p.time),
    input.map((p) => p.time)
  )
  assert.equal(output.at(-1).price, 4.25)
  assert.ok(output.slice(0, -1).every((p) => Number.isFinite(p.price)))
  assert.notDeepEqual(output.slice(0, -1), input.slice(0, -1))
})

test('empty, short and flat chart series retain their values', () => {
  for (const input of [
    [],
    [{ price: 2 }],
    [{ price: 2 }, { price: 3 }],
    Array.from({ length: 8 }, () => ({ price: 7 })),
  ])
    assert.deepEqual(smoothSeries(input), input)
})

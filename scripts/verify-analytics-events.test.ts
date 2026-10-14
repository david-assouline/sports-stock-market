import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  amountBucket,
  authMethod,
  eventParams,
} from '../apps/mobile/src/lib/analytics-events.ts'

test('trade events send a coarse amount band, never the exact total', () => {
  const params = eventParams({
    name: 'trade_buy',
    ticker: 'TOR',
    sport: 'Hockey',
    quantity: 5,
    amount: 123.45,
  })
  assert.deepEqual(params, {
    ticker: 'TOR',
    sport: 'Hockey',
    quantity: 5,
    amount_bucket: '100-499',
  })
  assert.ok(!Object.values(params).includes(123.45))
})

test('amount bands cover edges and bad input', () => {
  assert.equal(amountBucket(0), '0')
  assert.equal(amountBucket(Number.NaN), '0')
  assert.equal(amountBucket(9.99), '<10')
  assert.equal(amountBucket(10), '10-49')
  assert.equal(amountBucket(99.99), '50-99')
  assert.equal(amountBucket(999), '500-999')
  assert.equal(amountBucket(25_000), '1000+')
})

test('auth providers map to fixed labels', () => {
  assert.equal(authMethod('apple'), 'apple')
  assert.equal(authMethod('google'), 'google')
  assert.equal(authMethod('email'), 'email')
  assert.equal(authMethod(undefined), 'email')
  assert.equal(authMethod('someone@example.com'), 'email')
})

test('first trade sends only its side and sport, without account or transaction IDs', () => {
  assert.deepEqual(
    eventParams({ name: 'first_trade', side: 'buy', sport: 'Hockey' }),
    {
      side: 'buy',
      sport: 'Hockey',
    }
  )
  assert.deepEqual(
    eventParams({ name: 'first_trade', side: 'sell', sport: 'Football' }),
    {
      side: 'sell',
      sport: 'Football',
    }
  )
})

test('free-text parameters are capped at the GA4 limit', () => {
  const params = eventParams({ name: 'badge_earned', title: 'x'.repeat(300) })
  assert.equal(String(params.title).length, 100)
})

test('daily share reveal is an engagement event without player IDs or exact reward value', () => {
  assert.deepEqual(
    eventParams({
      name: 'daily_share_revealed',
      sport: 'Basketball',
      source: 'daily',
    }),
    { sport: 'Basketball', source: 'daily' }
  )
  assert.deepEqual(
    eventParams({
      name: 'daily_share_revealed',
      sport: 'Hockey',
      source: 'challenge',
    }),
    { sport: 'Hockey', source: 'challenge' }
  )
})

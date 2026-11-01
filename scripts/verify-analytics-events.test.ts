import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  accountOrigin,
  amountBucket,
  signupWeek,
  authMethod,
  eventParams,
  signupAgeBucket,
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

test('first trade sends its side, sport and a sign-up age band, without account or transaction IDs', () => {
  assert.deepEqual(
    eventParams({
      name: 'first_trade',
      side: 'buy',
      sport: 'Hockey',
      origin: 'unknown',
    }),
    { side: 'buy', sport: 'Hockey', since_signup: 'unknown', from: 'unknown' }
  )
  const createdAt = new Date(Date.now() - 2 * 60_000).toISOString()
  assert.deepEqual(
    eventParams({
      name: 'first_trade',
      side: 'sell',
      sport: 'Football',
      accountCreatedAt: createdAt,
      origin: 'direct',
    }),
    { side: 'sell', sport: 'Football', since_signup: '<5m', from: 'direct' }
  )
})

test('sign-up age bands are coarse and never negative', () => {
  const now = Date.parse('2026-10-31T12:00:00Z')
  const ago = (min: number) => new Date(now - min * 60_000).toISOString()
  assert.equal(signupAgeBucket(ago(30), now), '<1h')
  assert.equal(signupAgeBucket(ago(600), now), '<1d')
  assert.equal(signupAgeBucket(ago(3 * 1440), now), '<7d')
  assert.equal(signupAgeBucket(ago(30 * 1440), now), '7d+')
  assert.equal(signupAgeBucket(ago(-10), now), 'unknown')
  assert.equal(signupAgeBucket('not a date', now), 'unknown')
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

test('first-run funnel events send only fixed categories', () => {
  assert.deepEqual(eventParams({ name: 'signup_prompted', trigger: 'gift' }), {
    trigger: 'gift',
  })
  assert.deepEqual(
    eventParams({ name: 'first_team_picked', sport: 'Hockey' }),
    { sport: 'Hockey' }
  )
  assert.deepEqual(eventParams({ name: 'guest_gift_claimed' }), {})
  assert.deepEqual(
    eventParams({
      name: 'push_permission',
      prompt: 'full',
      outcome: 'denied',
    }),
    { prompt: 'full', outcome: 'denied' }
  )
})

test('first_trade says whether the player looked around as a guest first', () => {
  const created = '2026-11-01T12:00:00Z'
  assert.equal(accountOrigin('2026-11-01T11:00:00Z', created), 'guest')
  assert.equal(accountOrigin('2026-11-02T09:00:00Z', created), 'direct')
  assert.equal(accountOrigin(null, created), 'direct')
  assert.equal(accountOrigin('2026-11-01T11:00:00Z', undefined), 'unknown')
  assert.equal(accountOrigin('not a date', created), 'direct')
  assert.equal(
    eventParams({
      name: 'first_trade',
      side: 'buy',
      sport: 'Hockey',
      origin: 'guest',
    }).from,
    'guest'
  )
})

test('signup_week is the ISO week of the account, never anything finer', () => {
  assert.equal(signupWeek('2026-11-01T12:00:00Z'), '2026-W44') // a Sunday
  assert.equal(signupWeek('2026-11-02T00:30:00Z'), '2026-W45') // Monday
  assert.equal(signupWeek('2027-01-01T10:00:00Z'), '2026-W53') // Friday
  assert.equal(signupWeek('2026-12-29T10:00:00Z'), '2026-W53')
  assert.equal(signupWeek('2025-12-29T10:00:00Z'), '2026-W01')
  assert.equal(signupWeek(undefined), null)
  assert.equal(signupWeek('not a date'), null)
})

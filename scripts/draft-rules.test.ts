import assert from 'node:assert/strict'
import { test } from 'node:test'
import { eventParams } from '../apps/mobile/src/lib/analytics-events.ts'
import {
  draftDay,
  draftReturnPct,
  draftShareMessage,
  draftUrl,
  nextSpinIndex,
  percentileLine,
  pickReturnPct,
  settleLabel,
  shuffleFrames,
  type DraftSpin,
  type DraftTeam,
} from '../apps/mobile/src/lib/draft-rules.ts'

const team = (id: string, price = 1): DraftTeam => ({
  teamId: id,
  ticker: id.toUpperCase(),
  name: id,
  fullName: id,
  sport: 'NHL',
  color: '#000000',
  secondary: null,
  price,
})

const spins: DraftSpin[] = Array.from({ length: 5 }, (_, s) => ({
  sport: 'NHL',
  teams: [team(`a${s}`), team(`b${s}`), team(`c${s}`)],
}))

test('picks go in order and stop after five', () => {
  assert.equal(nextSpinIndex({ picks: [], spins }), 0)
  assert.equal(nextSpinIndex({ picks: ['a0', 'b1'], spins }), 2)
  assert.equal(
    nextSpinIndex({ picks: ['a0', 'a1', 'a2', 'a3', 'a4'], spins }),
    null
  )
})

test('return uses the price 24 hours after the pick once final, else the live price', () => {
  assert.equal(pickReturnPct({ pickPrice: 10, price: 15 }), 50)
  assert.ok(
    Math.abs(pickReturnPct({ pickPrice: 10, price: 15, endPrice: 12 }) - 20) <
      1e-9
  )
  assert.equal(pickReturnPct({ pickPrice: 0, price: 5 }), 0)
})

test('the draft score is the equal-weight average, matching the server fixture', () => {
  // verify-drafts.sql: A 10 → 12 three times, B 5 → 4 twice = +4%.
  const a = { pickPrice: 10, price: 15, endPrice: 12 }
  const b = { pickPrice: 5, price: 1, endPrice: 4 }
  assert.ok(Math.abs(draftReturnPct([a, b, a, b, a]) - 4) < 1e-9)
  assert.equal(draftReturnPct([]), 0)
})

test('percentile line reads naturally for live, final and lone drafts', () => {
  assert.equal(
    percentileLine({ status: 'final', percentile: 72, players: 40 }),
    "Better than 72% of the day's drafts"
  )
  assert.equal(
    percentileLine({ status: 'live', percentile: 100.4, players: 3 }),
    "Ahead of 100% of the day's drafts so far"
  )
  assert.equal(
    percentileLine({ status: 'live', percentile: null, players: 1 }),
    'First finished draft of the day'
  )
})

test('countdown to the final result', () => {
  const now = Date.parse('2026-10-27T12:00:00Z')
  assert.equal(settleLabel('2026-10-28T05:20:00Z', now), 'Final in 17h 20m')
  assert.equal(settleLabel('2026-10-27T15:00:00Z', now), 'Final in 3h')
  assert.equal(settleLabel('2026-10-27T12:00:30Z', now), 'Final in 1m')
  assert.equal(settleLabel('2026-10-27T11:00:00Z', now), 'Final soon')
})

test('share message carries the result link and brand-safe wording', () => {
  const msg = draftShareMessage({
    id: 'abc',
    returnPct: 3.26,
    status: 'live',
  })
  assert.equal(
    msg,
    'My Daily Draft is +3.3% so far. Think you can beat it? https://sportystocks.com/draft/abc'
  )
  assert.match(
    draftShareMessage({ id: 'x', returnPct: -2, status: 'final' }),
    /finished −2\.0%/
  )
  assert.equal(draftUrl('a b'), 'https://sportystocks.com/draft/a%20b')
  assert.doesNotMatch(msg, /\$|NHL|NBA|NFL|MLB|real money|cash/i)
})

test('shuffle ends on the spin itself', () => {
  const frames = shuffleFrames(spins, 2, 6, () => 0.5)
  assert.equal(frames.length, 6)
  assert.equal(frames.at(-1), spins[2]!.teams)
  assert.ok(frames.every((f) => f.length === 3))
  assert.deepEqual(shuffleFrames([], 0, 6), [])
})

test('the draft day is the New York date', () => {
  // 03:30 UTC is still the previous evening in New York.
  assert.equal(draftDay(new Date('2026-10-28T03:30:00Z')), '2026-10-27')
  assert.equal(draftDay(new Date('2026-10-28T04:30:00Z')), '2026-10-28')
  // Winter (EST, UTC-5).
  assert.equal(draftDay(new Date('2026-12-01T04:59:00Z')), '2026-11-30')
})

test('draft analytics send bounded categories only', () => {
  assert.deepEqual(eventParams({ name: 'draft_started', signedIn: false }), {
    signed_in: 'no',
  })
  assert.deepEqual(
    eventParams({ name: 'draft_submitted', signedIn: true, longshots: 9 }),
    { signed_in: 'yes', longshots: 5 }
  )
  assert.deepEqual(eventParams({ name: 'draft_shared', status: 'final' }), {
    status: 'final',
  })
})

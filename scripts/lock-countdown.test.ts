import assert from 'node:assert/strict'
import test from 'node:test'
import {
  LOCK_COUNTDOWN_MS,
  lockLabel,
  untilLabel,
} from '../apps/mobile/src/lib/lock-countdown'

const MIN = 60_000
const now = Date.UTC(2026, 10, 1, 16, 0)

test('the countdown shows only within six hours of the lock', () => {
  assert.equal(lockLabel(now + LOCK_COUNTDOWN_MS + MIN, false, now), null)
  assert.equal(lockLabel(now + LOCK_COUNTDOWN_MS, false, now), 'Locks in 6h')
  assert.equal(lockLabel(now + 42 * MIN, false, now), 'Locks in 42m')
  assert.equal(lockLabel(now + 130 * MIN, false, now), 'Locks in 2h 10m')
  assert.equal(lockLabel(now + 60 * MIN, false, now), 'Locks in 1h')
})

test('a lock that has passed shows nothing until the server locks the team', () => {
  assert.equal(lockLabel(now, false, now), null)
  assert.equal(lockLabel(now - MIN, false, now), null)
  assert.equal(lockLabel(null, false, now), null)
})

test('a locked team reads Locked, whatever the countdown says', () => {
  assert.equal(lockLabel(null, true, now), 'Locked')
  assert.equal(lockLabel(now + 42 * MIN, true, now), 'Locked')
})

test('minutes round up, so the last minute never reads 0m', () => {
  assert.equal(untilLabel(1_000), '1m')
  assert.equal(untilLabel(59 * MIN + 1), '1h')
  assert.equal(untilLabel(61 * MIN), '1h 1m')
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { boundedRead, readReducer } from '../apps/mobile/src/lib/query-state.ts'
import {
  TradeFailure,
  TradeSubmission,
} from '../apps/mobile/src/lib/trade-state.ts'

test('failed refresh keeps matching data and a successful retry clears the error', () => {
  let state = readReducer<number>(undefined, {
    type: 'start',
    key: 'alice:portfolio',
    request: 1,
  })
  state = readReducer(state, {
    type: 'success',
    key: 'alice:portfolio',
    request: 1,
    data: 1000,
  })
  state = readReducer(state, {
    type: 'start',
    key: 'alice:portfolio',
    request: 2,
  })
  state = readReducer(state, {
    type: 'failure',
    key: 'alice:portfolio',
    request: 2,
    error: 'Offline',
  })
  assert.equal(state?.data, 1000)
  assert.equal(state?.pending, false)
  assert.equal(state?.error, 'Offline')
  state = readReducer(state, {
    type: 'start',
    key: 'alice:portfolio',
    request: 3,
  })
  state = readReducer(state, {
    type: 'success',
    key: 'alice:portfolio',
    request: 3,
    data: 1005,
  })
  assert.equal(state?.data, 1005)
  assert.equal(state?.error, null)
})

test('account/filter switches remove old data and reject late results', () => {
  let state = readReducer<number>(undefined, {
    type: 'start',
    key: 'alice:ranks:all',
    request: 1,
  })
  state = readReducer(state, {
    type: 'success',
    key: 'alice:ranks:all',
    request: 1,
    data: 77,
  })
  state = readReducer(state, {
    type: 'start',
    key: 'bob:ranks:friends',
    request: 2,
  })
  assert.equal(state?.data, undefined)
  const switched = state
  assert.equal(
    readReducer(state, {
      type: 'success',
      key: 'alice:ranks:all',
      request: 1,
      data: 999,
    }),
    switched
  )
  assert.equal(
    readReducer(state, {
      type: 'failure',
      key: 'alice:ranks:all',
      request: 2,
      error: 'late',
    }),
    switched
  )
})

test('cancelled reads reject late success; valid empty data remains valid', () => {
  let state = readReducer<number>(undefined, {
    type: 'start',
    key: 'zero',
    request: 1,
  })
  state = readReducer(state, {
    type: 'success',
    key: 'zero',
    request: 1,
    data: 0,
  })
  assert.equal(state?.data, 0)
  state = readReducer(state, { type: 'start', key: 'zero', request: 2 })
  state = readReducer(state, { type: 'cancel', request: 2 })
  assert.equal(
    readReducer(state, { type: 'success', key: 'zero', request: 2, data: 999 }),
    state
  )
})

test('hanging reads finish with timeout and ordinary reads preserve errors/results', async () => {
  await assert.rejects(
    boundedRead(() => new Promise(() => {}), 10),
    /timed out/
  )
  assert.equal(await boundedRead(async () => 0, 100), 0)
  await assert.rejects(
    boundedRead(async () => {
      throw new Error('denied')
    }),
    /denied/
  )
})

test('rapid trade taps submit once and unknown outcomes stay locked', () => {
  const gate = new TradeSubmission()
  assert.equal(gate.begin(), true)
  assert.equal(gate.begin(), false)
  gate.reject(new TradeFailure('connection lost', true))
  assert.equal(gate.begin(), false)
  gate.reject(new Error('fetch failed'))
  assert.equal(gate.begin(), false)
})

test('explicit server rejection allows correction and resubmission', () => {
  const gate = new TradeSubmission()
  assert.equal(gate.begin(), true)
  gate.reject(new TradeFailure('Not enough coins', false))
  assert.equal(gate.begin(), true)
})

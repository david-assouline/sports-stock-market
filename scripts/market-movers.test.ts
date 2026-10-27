import assert from 'node:assert/strict'
import test from 'node:test'
import { topDailyMovers } from '../apps/mobile/src/lib/market-movers'
import { topMovers } from '../src/lib/market-movers'

test('movers exclude declines, missing comparisons, and invalid market values', () => {
  const teams = [
    { id: 'up', price: 24, changePct: 3 },
    { id: 'down', price: 10, changePct: -5 },
    { id: 'flat', price: 10, changePct: 0 },
    { id: 'missing', price: 10, changePct: NaN },
    { id: 'invalid', price: Infinity, changePct: 100 },
    { id: 'zero', price: 0, changePct: 10 },
  ]
  assert.deepEqual(
    topDailyMovers(teams).map((t) => t.id),
    ['up']
  )
})

test('movers select three strongest gains with stable ties without mutating market order', () => {
  const teams = [
    { id: 'd', price: 5, changePct: 2 },
    { id: 'b', price: 5, changePct: 8 },
    { id: 'a', price: 5, changePct: 8 },
    { id: 'c', price: 5, changePct: 4 },
  ]
  assert.deepEqual(
    topDailyMovers(teams).map((t) => t.id),
    ['a', 'b', 'c']
  )
  assert.deepEqual(
    teams.map((t) => t.id),
    ['d', 'b', 'a', 'c']
  )
  assert.deepEqual(topDailyMovers(teams, 0), [])
  assert.deepEqual(topDailyMovers([]), [])
})

test('decreases rank the biggest drop first and never fill with flat or rising teams', () => {
  const teams = [
    { id: 'rise', price: 5, changePct: 90 },
    { id: 'flat', price: 5, changePct: 0 },
    { id: 'b', price: 5, changePct: -20 },
    { id: 'a', price: 5, changePct: -20 },
    { id: 'small', price: 5, changePct: -1 },
    { id: 'invalid', price: 0, changePct: -90 },
  ]
  assert.deepEqual(
    topDailyMovers(teams, 3, 'down').map((t) => t.id),
    ['a', 'b', 'small']
  )
  assert.deepEqual(
    topDailyMovers(teams, 1, 'down').map((t) => t.id),
    ['a']
  )
  assert.deepEqual(topDailyMovers(teams.slice(0, 2), 3, 'down'), [])
})

test('trending price floor applies before ranking gains and declines, including the exact boundary', () => {
  const teams = [
    { id: 'cheap-rise', price: 0.49, changePct: 100 },
    { id: 'cheap-drop', price: 0.49, changePct: -100 },
    { id: 'boundary-rise', price: 0.5, changePct: 10 },
    { id: 'boundary-drop', price: 0.5, changePct: -10 },
    { id: 'eligible-rise', price: 1, changePct: 5 },
    { id: 'eligible-drop', price: 1, changePct: -5 },
  ]
  assert.deepEqual(
    topDailyMovers(teams, 1).map((t) => t.id),
    ['boundary-rise']
  )
  assert.deepEqual(
    topDailyMovers(teams, 1, 'down').map((t) => t.id),
    ['boundary-drop']
  )
  assert.deepEqual(
    topDailyMovers(teams).map((t) => t.id),
    ['boundary-rise', 'eligible-rise']
  )
  assert.deepEqual(
    topDailyMovers(teams, 3, 'down').map((t) => t.id),
    ['boundary-drop', 'eligible-drop']
  )
})

test('website movers apply the trending price floor before ranking moves in either direction', () => {
  const teams = [
    { id: 'cheap-rise', price: 0.49, prev_price: 0.1 },
    { id: 'cheap-drop', price: 0.11, prev_price: 0.5 },
    { id: 'boundary', price: 0.5, prev_price: 1 },
    { id: 'drop', price: 8, prev_price: 10 },
    { id: 'rise', price: 11, prev_price: 10 },
    { id: 'no-history', price: 20, prev_price: null },
    { id: 'zero-history', price: 20, prev_price: 0 },
  ]
  assert.deepEqual(
    topMovers(teams).map((t) => t.id),
    ['boundary', 'drop', 'rise']
  )
  assert.deepEqual(
    topMovers(teams, 1).map((t) => t.id),
    ['boundary']
  )
  assert.deepEqual(topMovers(teams, 0), [])
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { marketSections } from '../apps/mobile/src/lib/market-sections'
import { sharesForCoins } from '../apps/mobile/src/lib/trade-state'

test('coins buy whole shares, capped at what the player can afford', () => {
  assert.equal(sharesForCoins(100, 25, 500), 4)
  assert.equal(sharesForCoins(100, 0.3, 500), 333)
  assert.equal(sharesForCoins(250, 12.4, 500), 20)
  assert.equal(sharesForCoins(500, 1, 120), 120)
  assert.equal(sharesForCoins(100, 150, 500), 0)
  assert.equal(sharesForCoins(100, 0, 500), 0)
})

const team = (id: string, locksAt: number | null = null) => ({ id, locksAt })

test('market splits into your teams, playing soon and everyone', () => {
  const teams = [team('a'), team('b', 1), team('c'), team('d', 2), team('e')]
  const sections = marketSections(teams, {
    held: new Set(['c', 'd']),
    favoriteId: 'e',
    flat: false,
  })
  assert.deepEqual(
    sections.map((s) => [s.title, s.data.map((t) => t.id).join('')]),
    [
      ['Your teams', 'cd'],
      ['Playing soon', 'b'],
      ['Everyone', 'ea'],
    ]
  )
})

test('a search is one list with the favorite first; empty sections drop', () => {
  const teams = [team('a'), team('b'), team('c')]
  assert.deepEqual(
    marketSections(teams, { held: new Set(), favoriteId: 'c', flat: true }).map(
      (s) => [s.title, s.data.map((t) => t.id).join('')]
    ),
    [['Results', 'cab']]
  )
  assert.deepEqual(
    marketSections(teams, {
      held: new Set(),
      favoriteId: null,
      flat: false,
    }).map((s) => s.title),
    ['Everyone']
  )
  assert.deepEqual(
    marketSections([], { held: new Set(), favoriteId: null, flat: true }),
    []
  )
})

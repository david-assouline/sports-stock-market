import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  dailyChange,
  dailyMovers,
  gameLine,
  type MoverRow,
  type RecentGame,
} from '../src/app/movers/movers'

const row = (name: string, price: number, dayAgo: number | null): MoverRow => ({
  id: name,
  name,
  abbreviation: name.slice(0, 3).toUpperCase(),
  color: '#000000',
  secondaryColor: null,
  sportSlug: 'hockey',
  sportLabel: 'Hockey',
  price,
  dayAgoPrice: dayAgo,
})

test('daily change is the share price move in percent', () => {
  assert.equal(dailyChange(row('A', 11, 10))?.toFixed(1), '10.0')
  assert.equal(dailyChange(row('A', 11, null)), null)
  assert.equal(dailyChange(row('A', 11, 0)), null)
})

test('the 0.50 SC floor applies before ranking, and exactly 0.50 counts', () => {
  const { risers, fallers } = dailyMovers([
    row('Penny', 0.49, 0.2), // +145%, but below the floor
    row('Floor', 0.5, 0.4), // +25%, on the floor
    row('Big', 20, 19),
    row('Drop', 5, 6),
    row('Tiny drop', 0.3, 0.6), // below the floor
  ])
  assert.deepEqual(
    risers.map((m) => m.row.name),
    ['Floor', 'Big']
  )
  assert.deepEqual(
    fallers.map((m) => m.row.name),
    ['Drop']
  )
})

test('flat moves are left out and each side is capped', () => {
  const rows = [
    row('Flat', 10, 9.995),
    ...Array.from({ length: 7 }, (_, i) => row(`R${i}`, 10 + i, 9)),
  ]
  const { risers } = dailyMovers(rows, 5)
  assert.equal(risers.length, 5)
  assert.equal(risers[0]?.row.name, 'R6')
  assert.ok(!risers.some((m) => m.row.name === 'Flat'))
})

const game = (
  home: string,
  away: string,
  homeScore: string,
  awayScore: string,
  at: string
): RecentGame => ({
  homeTeam: home,
  awayTeam: away,
  scores: [
    { name: home, score: homeScore },
    { name: away, score: awayScore },
  ],
  commenceTime: at,
})

test('the game line reads the latest game from the team’s side', () => {
  const games = [
    game('Colorado Avalanche', 'Calgary Flames', '5', '2', '2026-11-01T02:00Z'),
    game('Calgary Flames', 'Seattle Kraken', '1', '0', '2026-10-30T02:00Z'),
  ]
  assert.equal(
    gameLine('Calgary Flames', games),
    'Lost to the Colorado Avalanche 5–2'
  )
  assert.equal(
    gameLine('Colorado Avalanche', games),
    'Beat the Calgary Flames 5–2'
  )
  assert.equal(gameLine('Toronto Maple Leafs', games), null)
})

test('a game without numeric scores gives no line', () => {
  const games: RecentGame[] = [
    {
      homeTeam: 'A',
      awayTeam: 'B',
      scores: null,
      commenceTime: '2026-11-01T00:00Z',
    },
  ]
  assert.equal(gameLine('A', games), null)
})

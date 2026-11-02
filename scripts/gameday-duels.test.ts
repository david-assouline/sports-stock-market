import assert from 'node:assert/strict'
import test from 'node:test'
import { duelLeader, recordLabel } from '../apps/mobile/src/lib/duel-labels'
import { dayBounds, gameDayRows, scoreOf } from '../apps/mobile/src/lib/gameday'
import { seriesLine, type Series } from '../apps/mobile/src/lib/playoff-series'

const team = (id: string, fullName: string, league: string) => ({
  id,
  fullName,
  league,
})
const game = (id: string, home: string, away: string, at: string) => ({
  id,
  commence_time: at,
  home_team: home,
  away_team: away,
  scores: null,
})

test('game day puts my games first, each in kickoff order, by sport', () => {
  const teams = [
    team('oil', 'Edmonton Oilers', 'NHL'),
    team('fla', 'Florida Panthers', 'NHL'),
    team('den', 'Denver Nuggets', 'NBA'),
    team('lal', 'Los Angeles Lakers', 'NBA'),
  ]
  const games = [
    game('g2', 'Denver Nuggets', 'Los Angeles Lakers', '2026-11-02T02:00:00Z'),
    game('g1', 'Edmonton Oilers', 'Florida Panthers', '2026-11-02T00:00:00Z'),
    game('g3', 'Unlisted FC', 'Nobody United', '2026-11-02T01:00:00Z'),
  ]
  const all = gameDayRows(games, teams, { mine: new Set(['lal']), sport: null })
  assert.deepEqual(
    all.mine.map((r) => r.game.id),
    ['g2']
  )
  assert.deepEqual(
    all.others.map((r) => r.game.id),
    ['g1']
  )
  const hockey = gameDayRows(games, teams, {
    mine: new Set(['lal']),
    sport: 'NHL',
  })
  assert.deepEqual(
    [...hockey.mine, ...hockey.others].map((r) => r.game.id),
    ['g1']
  )
})

test('a day runs local midnight to midnight; scores parse or stay null', () => {
  const { start, end } = dayBounds(new Date(2026, 10, 12, 15), -1)
  assert.equal(new Date(start).getDate(), 11)
  assert.equal(new Date(start).getHours(), 0)
  assert.equal(new Date(end).getDate(), 12)
  const g = {
    ...game('g', 'A', 'B', '2026-11-02T00:00:00Z'),
    scores: [
      { name: 'A', score: '3' },
      { name: 'B', score: 'x' },
    ],
  }
  assert.equal(scoreOf(g, 'A'), 3)
  assert.equal(scoreOf(g, 'B'), null)
  assert.equal(scoreOf(g, 'C'), null)
})

test('head-to-head record and leader', () => {
  assert.equal(recordLabel({ wins: 0, losses: 0, ties: 0 }), null)
  assert.equal(recordLabel({ wins: 4, losses: 2, ties: 0 }), '4–2')
  assert.equal(recordLabel({ wins: 4, losses: 2, ties: 1 }), '4–2–1')
  assert.equal(duelLeader({ myPct: 2.1, theirPct: 1.4 }), 'me')
  assert.equal(duelLeader({ myPct: -1, theirPct: 1.4 }), 'them')
  assert.equal(duelLeader({ myPct: null, theirPct: null }), 'even')
})

const side = (teamName: string, wins: number) => ({
  name: teamName,
  wins,
  id: null,
  ticker: null,
  teamName,
  color: null,
  secondary: null,
  price: null,
})
const series = (a: number, b: number, over = false): Series => ({
  teams: [side('Hurricanes', a), side('Golden Knights', b)],
  over,
  lastGame: null,
  nextGame: null,
})

test('series lines read like a broadcast', () => {
  assert.equal(seriesLine(series(3, 1)), 'Hurricanes lead 3–1')
  assert.equal(seriesLine(series(1, 2)), 'Golden Knights lead 2–1')
  assert.equal(seriesLine(series(2, 2)), 'Series tied 2–2')
  assert.equal(seriesLine(series(4, 2, true)), 'Hurricanes won 4–2')
})

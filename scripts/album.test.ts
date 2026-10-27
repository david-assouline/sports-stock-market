import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { ELIMINATED_LOCK_REASON } from '../src/lib/services/lock-reasons'
import {
  isSetComplete,
  parseAlbum,
  progressLabel,
  rewardLabel,
  seasonLabel,
  setLine,
  setStatus,
  teamCounts,
  teamTileState,
} from '../apps/mobile/src/lib/album'

const team = (held: boolean, buyable = true, eliminated = false) => ({
  held,
  buyable,
  eliminated,
})

test('a set completes only when every counting team is held at once', () => {
  assert.equal(isSetComplete([team(true), team(true), team(true)]), true)
  assert.equal(isSetComplete([team(true), team(false), team(true)]), false)
})

test('teams below the buy floor do not count either way', () => {
  assert.equal(teamCounts(0.5, false), true)
  assert.equal(teamCounts(0.49, false), false)
  assert.equal(isSetComplete([team(true), team(false, false)]), true)
  // Holding a below-floor team doesn't stand in for a missing one.
  assert.equal(isSetComplete([team(false), team(true, false)]), false)
  // A set where nothing can be bought never completes.
  assert.equal(isSetComplete([team(true, false), team(false, false)]), false)
})

test('an eliminated team closes the set', () => {
  assert.equal(teamCounts(5, true), false)
  assert.equal(isSetComplete([team(true), team(true, false, true)]), false)
})

test('crest looks: held, missing, dimmed', () => {
  assert.equal(teamTileState(team(true)), 'held')
  assert.equal(teamTileState(team(false)), 'missing')
  assert.equal(teamTileState(team(true, false)), 'unavailable')
})

test('set status and copy', () => {
  const base = {
    total: 8,
    held: 6,
    closed: false,
    complete: false,
    rewarded: false,
  }
  assert.equal(setStatus(base), 'open')
  assert.equal(progressLabel(base), '6/8')
  assert.equal(setLine(base), '2 teams to go')
  assert.equal(setLine({ ...base, held: 7 }), '1 team to go')
  assert.equal(setStatus({ ...base, closed: true }), 'closed')
  assert.equal(setLine({ ...base, closed: true }), 'Closed for this season')
  // A set rewarded before it closed still shows as won.
  assert.equal(setStatus({ ...base, closed: true, rewarded: true }), 'rewarded')
  assert.equal(setStatus({ ...base, total: 0, held: 0 }), 'empty')
  assert.equal(rewardLabel(3), '3 shares')
  assert.equal(rewardLabel(25), '25 shares')
  assert.equal(rewardLabel(1), '1 share')
})

test('season labels follow how each sport says it', () => {
  assert.equal(seasonLabel('NFL', 2027), '2026-27')
  assert.equal(seasonLabel('NHL', 2030), '2029-30')
  assert.equal(seasonLabel('MLB', 2026), '2026')
})

test('parseAlbum normalises the RPC answer and drops unknown sports', () => {
  const album = parseAlbum({
    granted: ['a', 7],
    sports: [
      {
        sport: 'NFL',
        season: 2027,
        total: '32',
        held: 3,
        closed: false,
        complete: false,
        rewarded: false,
        shares: 25,
        divisions: [
          {
            division: 'AFC East',
            total: 4,
            held: 3,
            shares: 3,
            teams: [
              {
                id: 't1',
                ticker: 'BUF',
                name: 'Bills',
                color: '#00338D',
                held: true,
                buyable: true,
              },
              {
                id: 't2',
                ticker: 'MIA',
                name: 'Dolphins',
                color: null,
                secondary: '#FC4C02',
              },
            ],
          },
        ],
      },
      { sport: 'XFL', divisions: [] },
    ],
  })
  assert.deepEqual(album.granted, ['a'])
  assert.equal(album.sports.length, 1)
  const nfl = album.sports[0]!
  assert.equal(nfl.total, 32)
  assert.equal(nfl.divisions[0]?.teams[1]?.held, false)
  assert.equal(nfl.divisions[0]?.teams[1]?.secondary, '#FC4C02')
  assert.equal(nfl.divisions[0]?.teams[0]?.secondary, null)
  assert.deepEqual(parseAlbum(null), { granted: [], sports: [] })
})

test('album migration: keys, rewards, closure reason and grants', () => {
  const dir = new URL('../supabase/migrations/', import.meta.url)
  const file = readdirSync(dir).find((f) =>
    f.endsWith('_create_season_album.sql')
  )
  assert.ok(file, 'missing album migration')
  const sql = readFileSync(new URL(file, dir), 'utf8')
  assert.match(
    sql,
    /'album:'\|\|s\.sport::text\|\|':'\|\|s\.season\|\|COALESCE\(':'\|\|s\.division,''\)/
  )
  assert.match(sql, /CASE WHEN s\.division IS NULL THEN 25 ELSE 3 END/)
  assert.ok(sql.includes(`lock_reason='${ELIMINATED_LOCK_REASON}'`))
  assert.match(sql, /tp\.current_price>=0\.5/)
  assert.match(
    sql,
    /GRANT EXECUTE ON FUNCTION public\.get_album\(\) TO authenticated/
  )
  assert.doesNotMatch(
    sql,
    /'(NFL|NBA|NHL|MLB) [A-Z]/,
    'league name in a division'
  )
})

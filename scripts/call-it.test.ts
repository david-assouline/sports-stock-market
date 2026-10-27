import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import {
  CALL_MILESTONES,
  CALL_VOID_AFTER_MS,
  callRuns,
  callStreak,
  matchupLine,
  milestoneHint,
  milestoneKeys,
  nextMilestone,
  pickLine,
  resultLine,
  settleCall,
  streakLine,
  toCallState,
  type CallRow,
} from '../apps/mobile/src/lib/call-it'

const kickoff = Date.parse('2026-10-27T23:08:00Z')
const hour = 3_600_000

test('settles a completed game by the picked side', () => {
  const game = { completed: true, homeScore: 5, awayScore: 3 }
  assert.equal(settleCall(game, true, kickoff, kickoff + 4 * hour), 'win')
  assert.equal(settleCall(game, false, kickoff, kickoff + 4 * hour), 'loss')
  const away = { completed: true, homeScore: 2, awayScore: 4 }
  assert.equal(settleCall(away, false, kickoff, kickoff + 4 * hour), 'win')
})

test('a tie is void', () => {
  const tie = { completed: true, homeScore: 3, awayScore: 3 }
  assert.equal(settleCall(tie, true, kickoff, kickoff + hour), 'void')
})

test('no result waits, then goes void 3 days after kickoff', () => {
  const live = { completed: false, homeScore: 1, awayScore: 0 }
  assert.equal(settleCall(live, true, kickoff, kickoff + hour), null)
  assert.equal(settleCall(null, true, kickoff, kickoff + 2 * 86_400_000), null)
  assert.equal(
    settleCall(live, true, kickoff, kickoff + CALL_VOID_AFTER_MS - 1),
    null
  )
  assert.equal(
    settleCall(live, true, kickoff, kickoff + CALL_VOID_AFTER_MS),
    'void'
  )
  // Completed without numeric scores also waits for the timeout.
  const blank = { completed: true, homeScore: null, awayScore: null }
  assert.equal(settleCall(blank, true, kickoff, kickoff + hour), null)
  assert.equal(
    settleCall(blank, true, kickoff, kickoff + CALL_VOID_AFTER_MS),
    'void'
  )
})

const rows = (spec: string): CallRow[] =>
  spec.split('').map((ch, i) => ({
    day: `2026-10-${String(i + 1).padStart(2, '0')}`,
    result:
      ch === 'W'
        ? 'win'
        : ch === 'L'
          ? 'loss'
          : ch === 'V'
            ? 'void'
            : ch === '?'
              ? null
              : ('skip' as never),
  }))
// '-' days are skipped (no call), so drop them.
const calls = (spec: string) => rows(spec).filter((r) => r.result !== 'skip')

test('skips and voids do not break a streak; a wrong call does', () => {
  assert.equal(callStreak(calls('WW-VW')), 3)
  assert.equal(callStreak(calls('WWWL')), 0)
  assert.equal(callStreak(calls('WWWLWW')), 2)
  assert.equal(callStreak([]), 0)
  // Order of input doesn't matter.
  assert.equal(callStreak(calls('WW-VW').reverse()), 3)
})

test('a call still waiting holds later wins back, a later loss still ends it', () => {
  assert.equal(callStreak(calls('WW?W')), 2)
  assert.equal(callStreak(calls('WW?L')), 0)
  assert.deepEqual(callRuns(calls('WW?WWW')), [
    { firstDay: '2026-10-01', wins: 2 },
  ])
})

test('runs and milestone keys: each run earns its own', () => {
  assert.deepEqual(callRuns(calls('WWVWLWWW')), [
    { firstDay: '2026-10-01', wins: 3 },
    { firstDay: '2026-10-06', wins: 3 },
  ])
  assert.deepEqual(milestoneKeys(calls('WWVWLWWW')), [
    'call-streak-3:2026-10-01',
    'call-streak-3:2026-10-06',
  ])
  assert.deepEqual(milestoneKeys(calls('W'.repeat(15))), [
    'call-streak-3:2026-10-01',
    'call-streak-7:2026-10-01',
    'call-streak-15:2026-10-01',
  ])
  assert.deepEqual(milestoneKeys(calls('WWLWW')), [])
})

test('milestones pay 1, 2 and 5 shares at 3, 7 and 15', () => {
  assert.deepEqual(
    CALL_MILESTONES.map((m) => [m.at, m.shares]),
    [
      [3, 1],
      [7, 2],
      [15, 5],
    ]
  )
  assert.deepEqual(nextMilestone(0), { at: 3, shares: 1 })
  assert.deepEqual(nextMilestone(3), { at: 7, shares: 2 })
  assert.deepEqual(nextMilestone(14), { at: 15, shares: 5 })
  assert.equal(nextMilestone(15), null)
})

test('copy', () => {
  assert.equal(milestoneHint(0), 'Call 3 in a row for a gift')
  assert.equal(milestoneHint(1), '2 more right for a gift')
  assert.equal(milestoneHint(5), '2 more right for a 2-share gift')
  assert.equal(milestoneHint(15), null)
  assert.equal(streakLine(1), null)
  assert.equal(streakLine(3), '🔥 3 in a row')
  const team = (name: string) => ({
    id: name,
    name,
    fullName: name,
    ticker: name.slice(0, 3).toUpperCase(),
    color: '#000',
    secondary: null,
    league: 'MLB',
  })
  assert.equal(
    matchupLine({ home: team('Rays'), away: team('Brewers') }),
    'Brewers vs Rays'
  )
  assert.equal(
    pickLine('Brewers', false, '8:08 PM'),
    'You picked the Brewers · locks at 8:08 PM'
  )
  assert.equal(
    pickLine('Brewers', true, '8:08 PM'),
    'You picked the Brewers · locked in'
  )
  const base = {
    day: '2026-10-26',
    pick: 'Brewers',
    home: 'Rays',
    away: 'Brewers',
  }
  assert.equal(
    resultLine({ ...base, result: 'win', homeScore: 3, awayScore: 5 }),
    'Brewers won 5–3. You called it.'
  )
  assert.equal(
    resultLine({ ...base, result: 'loss', homeScore: 6, awayScore: 2 }),
    'Rays won 6–2. Streak reset.'
  )
  assert.equal(
    resultLine({ ...base, result: 'void', homeScore: 4, awayScore: 4 }),
    'Brewers and Rays tied. Streak safe.'
  )
  assert.equal(
    resultLine({ ...base, result: 'void', homeScore: null, awayScore: null }),
    'No result for Brewers vs Rays. Streak safe.'
  )
  // No em-dash asides, no league names in copy.
  for (const line of [milestoneHint(0), milestoneHint(4), streakLine(7)])
    assert.ok(line && !line.includes('—'))
})

test('toCallState normalises the RPC payload', () => {
  const s = toCallState({
    day: '2026-10-27',
    featured: {
      gameId: 'g',
      kickoff: '2026-10-28T00:08:00Z',
      lockSeconds: '3600',
      locked: false,
      home: { id: 'h', name: 'Rays', ticker: 'TB', color: '#092C5C' },
      away: { id: 'a', name: 'Brewers', ticker: 'MIL', color: '#12284B' },
    },
    pick: 'a',
    pending: null,
    last: null,
    streak: '2',
    best: 4,
    next: { at: 3, shares: 1 },
    granted: 0,
  })
  assert.equal(s.featured?.lockSeconds, 3600)
  assert.equal(s.featured?.away.name, 'Brewers')
  assert.equal(s.streak, 2)
  assert.equal(s.pick, 'a')
  assert.equal(toCallState({ featured: null }).featured, null)
})

test('the server mirrors these rules', () => {
  const dir = new URL('../supabase/migrations/', import.meta.url)
  const file = readdirSync(dir).find((f) =>
    f.endsWith('_create_calls_table.sql')
  )
  assert.ok(file, 'missing calls migration')
  const sql = readFileSync(new URL(file, dir), 'utf8')
  assert.match(sql, /PRIMARY KEY \(user_id,day\)/)
  assert.match(sql, /\(3,1\),\(7,2\),\(15,5\)/)
  assert.match(sql, /INTERVAL '3 days'/)
  assert.match(sql, /'call-streak-'\|\|v\.at\|\|':'\|\|r\.first_day/)
  assert.match(sql, /NOW\(\)>=f\.kickoff THEN RAISE EXCEPTION/)
  assert.doesNotMatch(sql, /'called-it'\s*,/)
})

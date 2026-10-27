import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { drawOdds } from '../apps/mobile/src/lib/gift-odds'
import {
  featuredLine,
  friendStreakLabel,
  needsQuest,
  questStatus,
  sendableLabel,
  weightedIndex,
  type GameQuests,
} from '../apps/mobile/src/lib/quests'

const migrations = new URL('../supabase/migrations/', import.meta.url)
function migration(suffix: string) {
  const file = readdirSync(migrations).find((f) => f.endsWith(suffix))
  assert.ok(file, `missing migration *${suffix}`)
  return readFileSync(new URL(file, migrations), 'utf8')
}

const quests = (over: Partial<GameQuests> = {}): GameQuests => ({
  day: '2026-10-27',
  items: [
    { key: 'gift', name: 'Open today’s free share', done: true },
    { key: 'trade', name: 'Make a trade', done: false },
    { key: 'movers', name: 'Check today’s movers on Market', done: false },
  ],
  completed: false,
  unlocks_at: null,
  unlock_seconds: 0,
  rewarded: false,
  month_sets: 3,
  month_target: 20,
  ...over,
})

test('only quests in today’s set and not done are worth reporting', () => {
  assert.equal(needsQuest(quests(), 'trade'), true)
  assert.equal(needsQuest(quests(), 'gift'), false)
  assert.equal(needsQuest(quests(), 'friend'), false)
  assert.equal(needsQuest(null, 'movers'), false)
})

test('quest status follows the kickoff unlock', () => {
  const time = () => '8:00 PM'
  assert.equal(questStatus(quests(), time), 'Finish 3 for a gift')
  assert.equal(
    questStatus(
      quests({
        completed: true,
        unlocks_at: '2026-10-28T00:00:00Z',
        unlock_seconds: 3600,
      }),
      time
    ),
    'Gift at kickoff, 8:00 PM'
  )
  // Kickoff passed but the gift isn't granted until the next sync.
  assert.equal(
    questStatus(quests({ completed: true, unlocks_at: 'x' }), time),
    'Gift on its way'
  )
  assert.equal(
    questStatus(quests({ completed: true, rewarded: true }), time),
    'Done for today'
  )
})

test('featured line is one line, and only for a real boost', () => {
  assert.equal(
    featuredLine({ home: 'Yankees', away: 'Dodgers', weight: 3 }),
    'Featured: Dodgers vs Yankees · 3× in today’s draw'
  )
  assert.equal(featuredLine({ home: 'A', away: 'B', weight: 1 }), null)
  assert.equal(featuredLine(undefined), null)
})

test('featured odds use the weighted tier totals the server drew with', () => {
  // 1 Legendary team (featured, weight 3) among 74: 3 of 76 weight.
  const odds = drawOdds({
    tiers: { legendary: 1, elite: 4, epic: 18, rare: 24, common: 27 },
    pool: 74,
    tierWeights: { legendary: 3, elite: 4, epic: 18, rare: 24, common: 27 },
    poolWeight: 76,
  })
  assert.deepEqual(
    odds.map((o) => [o.rarity.key, o.percent]),
    [
      ['legendary', '4'],
      ['elite', '5'],
      ['epic', '24'],
      ['rare', '32'],
      ['common', '36'],
    ]
  )
  // Without weights the plain counts apply.
  assert.equal(
    drawOdds({ tiers: { legendary: 1, common: 3 }, pool: 4 })[0]?.percent,
    '25'
  )
})

test('weighted index matches the weights', () => {
  assert.equal(weightedIndex([3, 1, 1], 0), 0)
  assert.equal(weightedIndex([3, 1, 1], 0.59), 0)
  assert.equal(weightedIndex([3, 1, 1], 0.6), 1)
  assert.equal(weightedIndex([3, 1, 1], 0.99), 2)
  assert.equal(weightedIndex([0, 0], 0.7), 1)
  let hits = 0
  for (let i = 0; i < 1000; i++)
    if (weightedIndex([3, 1, 1], i / 1000) === 0) hits++
  assert.equal(hits, 600)
})

test('friend copy', () => {
  assert.equal(friendStreakLabel(0), 'Open today to start')
  assert.equal(friendStreakLabel(12), '12-day streak')
  assert.equal(sendableLabel(1), '1 gifted share')
  assert.equal(sendableLabel(3), '3 gifted shares')
})

test('the server boosts featured teams 3× in daily and quest draws only', () => {
  const sql = migration('_create_game_featured_matchup.sql')
  assert.match(sql, /weight SMALLINT NOT NULL DEFAULT 3/)
  assert.match(sql, /p_kind IN \('daily','quest'\)/)
  assert.match(sql, /ORDER BY -ln\(1-random\(\)\)\/pool\.weight/)
  // Sent shares and picks never use up Epic-first gifts.
  assert.match(sql, /kind NOT IN \('sent','pick'\)/)
})

test('quest copy stays one short line, without banned words', () => {
  const sql = migration('_create_daily_quests.sql')
  const names = [...sql.matchAll(/\('[a-z-]+','([^']+)',\d\)/g)].map(
    (m) => m[1]!
  )
  assert.equal(names.length, 5)
  for (const name of names) {
    assert.ok(name.length <= 32, name)
    assert.doesNotMatch(name, /unlock|seamless|elevate|—|NFL|NBA|NHL|MLB/i)
  }
})

test('sending: mutual 3+ days, 1 a day sent, 3 a day received, gifted shares only', () => {
  const sql = migration('_create_friend_streaks_picks_sends.sql')
  assert.match(sql, /are_mutual_friends\(p_sender,p_friend,3\)/)
  assert.match(sql, /UNIQUE \(sender_id,sender_day\)/)
  assert.match(sql, />=3\s+THEN 'They got 3 shares today/)
  assert.match(sql, /kind<>'sent'/)
  assert.match(sql, /type='SELL'/)
})

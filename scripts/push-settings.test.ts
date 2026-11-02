import assert from 'node:assert/strict'
import test from 'node:test'
import {
  isResting,
  planPush,
  pushCandidateSchema,
  pushKinds,
  type PushCandidate,
  type PushHistoryItem,
} from '../src/lib/services/push-notification-plan'
import {
  groupOn,
  PUSH_GROUPS,
  withGroup,
} from '../apps/mobile/src/lib/push-groups'

const candidate = (over: Partial<PushCandidate> = {}): PushCandidate =>
  pushCandidateSchema.parse({
    user_id: 'u1',
    timezone: 'America/New_York',
    streak: 0,
    last_open_date: '2026-11-01',
    last_open_at: '2026-11-01T20:00:00Z',
    tokens: [{ token: 't', platform: 'ios' }],
    history: [],
    gifts: { count: 2, latest_id: 'g1', latest_at: '2026-11-02T08:00:00Z' },
    game_moves: [],
    payouts: [],
    week_start: '2026-11-02T05:00:00Z',
    weekly_gain: null,
    weekly_gain_prev: null,
    passed_by: [],
    recap: { week: '2026-10-26', start_value: 1000, end_value: 1042.5 },
    ...over,
  })

// Monday Nov 2, 2026, 10:00 in New York.
const monday = new Date('2026-11-02T15:00:00Z')

const sent = (
  kind: PushHistoryItem['kind'],
  day: string,
  opened = false
): PushHistoryItem => ({
  id: `${kind}-${day}`,
  kind,
  ref: `${kind}:${day}`,
  status: 'sent',
  local_day: day,
  sent_at: `${day}T14:00:00Z`,
  opened_at: opened ? `${day}T15:00:00Z` : null,
})

test('a muted kind is skipped and the next one goes', () => {
  assert.equal(planPush(candidate(), monday).send?.kind, 'recap')
  assert.equal(
    planPush(candidate({ muted: ['recap'] }), monday).send?.kind,
    'gift'
  )
  assert.equal(
    planPush(candidate({ muted: ['recap', 'gift'] }), monday).skip,
    'nothing_to_send'
  )
})

test('older apps send no muted list; it reads as none', () => {
  const c = pushCandidateSchema.parse({ ...candidate(), muted: null })
  assert.deepEqual(c.muted, [])
})

test('four unopened pushes of a kind rest it for 14 days', () => {
  const ignored = [
    sent('gift', '2026-10-12'),
    sent('gift', '2026-10-18'),
    sent('gift', '2026-10-24'),
    sent('gift', '2026-10-30'),
  ]
  assert.equal(isResting('gift', ignored, monday), true)
  // One of them opened: not resting.
  assert.equal(
    isResting(
      'gift',
      [...ignored.slice(0, 3), sent('gift', '2026-10-30', true)],
      monday
    ),
    false
  )
  // Only three in the window.
  assert.equal(isResting('gift', ignored.slice(1), monday), false)
  // Two weeks after the newest, it gets another try.
  assert.equal(
    isResting('gift', ignored, new Date('2026-11-13T15:00:00Z')),
    false
  )
  // Payouts never rest.
  assert.equal(
    isResting(
      'payout',
      ignored.map((h) => ({ ...h, kind: 'payout' as const })),
      monday
    ),
    false
  )
  // A resting gift lets the streak go instead (Monday 19:00, streak at risk).
  const evening = new Date('2026-11-03T00:00:00Z')
  const plan = planPush(
    candidate({
      recap: null,
      history: ignored,
      streak: 5,
      last_open_date: '2026-11-01',
    }),
    evening
  )
  assert.equal(plan.send?.kind, 'streak')
})

test('a switch covers all its kinds; partly muted still reads as on', () => {
  const gifts = PUSH_GROUPS.find((g) => g.key === 'gifts')!
  assert.deepEqual(withGroup([], gifts, false), ['gift', 'streak'])
  assert.deepEqual(withGroup(['gift', 'recap', 'streak'], gifts, true), [
    'recap',
  ])
  assert.equal(groupOn(['gift'], gifts), true)
  assert.equal(groupOn(['gift', 'streak'], gifts), false)
  // Every switch maps to kinds the server accepts.
  const kinds = PUSH_GROUPS.flatMap((g) => [...g.kinds])
  assert.ok(kinds.every((k) => (pushKinds as readonly string[]).includes(k)))
})

test('a sport back from the off-season is announced once to those who asked', () => {
  const opens = [{ sport: 'MLB', reopened_at: '2026-11-02T12:00:00Z' }]
  const plan = planPush(candidate({ season_opens: opens }), monday)
  assert.equal(plan.send?.kind, 'season_open')
  assert.equal(plan.send?.ref, 'season_open:MLB:2026-11-02')
  assert.equal(
    plan.send?.body,
    'Baseball is back. Pick your teams before the first game.'
  )
  const done = {
    ...sent('season_open', '2026-11-01'),
    ref: 'season_open:MLB:2026-11-02',
  }
  assert.equal(
    planPush(candidate({ season_opens: opens, history: [done] }), monday).send
      ?.kind,
    'recap'
  )
  assert.equal(
    planPush(candidate({ season_opens: opens, muted: ['season_open'] }), monday)
      .send?.kind,
    'recap'
  )
})

test('a head-to-head challenge goes after gifts, once per challenge', () => {
  const invites = [{ id: 'd1', challenger: 'Jordan' }]
  const plan = planPush(
    candidate({
      recap: null,
      gifts: { count: 0, latest_id: null, latest_at: null },
      duel_invites: invites,
    }),
    monday
  )
  assert.equal(plan.send?.kind, 'duel')
  assert.equal(plan.send?.data.path, '/ranks')
  assert.equal(
    plan.send?.body,
    'Jordan challenged you to a head-to-head this week. Biggest % gain wins.'
  )
  // A waiting gift goes first.
  assert.equal(
    planPush(candidate({ recap: null, duel_invites: invites }), monday).send
      ?.kind,
    'gift'
  )
})

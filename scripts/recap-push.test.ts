import assert from 'node:assert/strict'
import test from 'node:test'
import {
  planPush,
  pushCandidateSchema,
  recapCopy,
  type PushCandidate,
} from '../src/lib/services/push-notification-plan'

const candidate = (over: Partial<PushCandidate> = {}): PushCandidate =>
  pushCandidateSchema.parse({
    user_id: 'u1',
    timezone: 'America/New_York',
    streak: 0,
    last_open_date: '2026-11-01',
    last_open_at: '2026-11-01T20:00:00Z',
    tokens: [{ token: 't', platform: 'ios' }],
    history: [],
    gifts: { count: 0, latest_id: null, latest_at: null },
    game_moves: [],
    payouts: [],
    week_start: '2026-11-02T05:00:00Z',
    weekly_gain: null,
    weekly_gain_prev: null,
    passed_by: [],
    recap: { week: '2026-10-26', start_value: 1000, end_value: 1042.5 },
    ...over,
  })

// Monday Nov 2, 2026: 15:00 UTC is 10:00 in New York.
const monday = new Date('2026-11-02T15:00:00Z')

test('the recap goes out Monday morning, once a week', () => {
  const plan = planPush(candidate(), monday)
  assert.equal(plan.send?.kind, 'recap')
  assert.equal(plan.send?.ref, 'recap:2026-10-26')
  assert.equal(plan.send?.data.path, '/recap')
  assert.equal(
    plan.send?.body,
    'Your week: +4.3% (+42.50 SC). See how your teams did.'
  )
  const sent = {
    id: 'p1',
    kind: 'recap' as const,
    ref: 'recap:2026-10-26',
    status: 'sent' as const,
    local_day: '2026-11-02',
    sent_at: '2026-11-02T14:00:00Z',
    opened_at: null,
  }
  const tuesday = new Date('2026-11-03T15:00:00Z')
  assert.equal(
    planPush(
      candidate({ history: [{ ...sent, local_day: '2026-11-02' }] }),
      tuesday
    ).skip,
    'nothing_to_send'
  )
})

test('not before 9:00, and not after Tuesday', () => {
  assert.equal(
    planPush(candidate(), new Date('2026-11-02T13:30:00Z')).skip, // 8:30
    'nothing_to_send'
  )
  assert.equal(
    planPush(candidate(), new Date('2026-11-03T15:00:00Z')).send?.kind,
    'recap'
  )
  assert.equal(
    planPush(candidate(), new Date('2026-11-04T15:00:00Z')).skip,
    'nothing_to_send'
  )
})

test('a held team’s game result still comes first', () => {
  const plan = planPush(
    candidate({
      game_moves: [
        {
          team_id: 'oilers',
          team_name: 'Oilers',
          full_name: 'Edmonton Oilers',
          sport: 'NHL',
          game_id: 'g1',
          commence_time: '2026-11-02T00:00:00Z',
          team_score: 4,
          opponent_score: 1,
          opponent_name: 'Flames',
          quantity: 3,
          price_before: 5,
          price_now: 6,
        },
      ],
    }),
    monday
  )
  assert.equal(plan.send?.kind, 'game_result')
})

test('no recap without last week’s values or an opening value', () => {
  assert.notEqual(
    planPush(candidate({ recap: null }), monday).send?.kind,
    'recap'
  )
  assert.notEqual(
    planPush(
      candidate({
        recap: { week: '2026-10-26', start_value: 0, end_value: 5 },
      }),
      monday
    ).send?.kind,
    'recap'
  )
})

test('recap copy for a losing week, and no push for a flat one', () => {
  assert.equal(
    recapCopy(1000, 950),
    'Your week: −5.0% (−50.00 SC). See how your teams did.'
  )
  assert.notEqual(
    planPush(
      candidate({
        recap: { week: '2026-10-26', start_value: 1000, end_value: 1000.2 },
      }),
      monday
    ).send?.kind,
    'recap'
  )
})

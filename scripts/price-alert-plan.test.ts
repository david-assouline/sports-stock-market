import assert from 'node:assert/strict'
import test from 'node:test'
import {
  planPriceAlert,
  PRICE_ALERTS_PER_DAY,
  type PriceAlertCandidate,
  type PriceAlertTrigger,
} from '../src/lib/services/price-alert-plan'
import {
  planPush,
  pushCandidateSchema,
} from '../src/lib/services/push-notification-plan'

// 2026-11-02 15:00 UTC is 10:00 in New York.
const now = new Date('2026-11-02T15:00:00Z')
const today = '2026-11-02'

const trigger = (over: Partial<PriceAlertTrigger> = {}): PriceAlertTrigger => ({
  team_id: 'oilers',
  team_name: 'Oilers',
  price: 5.5,
  prev_price: 5,
  target_price: null,
  target_above: null,
  target_hit: false,
  move_alert_day: null,
  ...over,
})

const candidate = (
  triggers: PriceAlertTrigger[],
  over: Partial<PriceAlertCandidate> = {}
): PriceAlertCandidate => ({
  user_id: 'u1',
  timezone: 'America/New_York',
  last_open_at: '2026-11-02T13:00:00Z',
  tokens: [{ token: 'ExponentPushToken[x]', platform: 'ios' }],
  history: [],
  triggers,
  ...over,
})

const sentAlert = (i: number) => ({
  id: `p${i}`,
  kind: 'price_alert' as const,
  ref: null,
  status: 'sent' as const,
  local_day: today,
  sent_at: `2026-11-02T1${i}:00:00Z`,
  opened_at: null,
})

test('a reached alert price leads, and other moves are counted', () => {
  const plan = planPriceAlert(
    candidate([
      trigger({ team_id: 'jets', team_name: 'Jets', price: 3, prev_price: 2 }),
      trigger({
        price: 5.31,
        prev_price: 5.2,
        target_price: 5.3,
        target_above: true,
        target_hit: true,
      }),
    ]),
    now
  )
  assert.equal(
    plan.send?.body,
    'Oilers: up to 5.31 SC, past your 5.30 SC alert. 1 more watched team moved.'
  )
  assert.equal(plan.send?.data.path, '/team/oilers')
  assert.deepEqual(plan.send?.reachedTeamIds, ['oilers'])
  assert.deepEqual(plan.send?.movedTeamIds, ['jets'])
})

test('the biggest move leads when no alert price was reached', () => {
  const plan = planPriceAlert(
    candidate([
      trigger({ team_id: 'a', team_name: 'Jets', price: 4.4, prev_price: 4 }),
      trigger({ team_id: 'b', team_name: 'Kings', price: 3, prev_price: 4 }),
    ]),
    now
  )
  assert.equal(
    plan.send?.body,
    'Kings: down 25% today, to 3.00 SC. 1 more watched team moved.'
  )
})

test('moves need 10%, a 0.50 floor, and alert once a day per team', () => {
  const small = trigger({ price: 5.4, prev_price: 5 })
  const penny = trigger({ price: 0.49, prev_price: 0.3 })
  const already = trigger({ move_alert_day: today })
  for (const t of [small, penny, already])
    assert.equal(planPriceAlert(candidate([t]), now).skip, 'nothing_to_send')
  const floor = trigger({ price: 0.5, prev_price: 0.4 })
  assert.ok(planPriceAlert(candidate([floor]), now).send)
  const yesterday = trigger({ move_alert_day: '2026-11-01' })
  assert.ok(planPriceAlert(candidate([yesterday]), now).send)
})

test('quiet hours hold alerts for the morning', () => {
  const late = new Date('2026-11-03T03:30:00Z') // 22:30 in New York
  assert.equal(planPriceAlert(candidate([trigger()]), late).skip, 'quiet_hours')
})

test('at most three price alerts a local day', () => {
  const history = Array.from({ length: PRICE_ALERTS_PER_DAY }, (_, i) =>
    sentAlert(i)
  )
  assert.equal(
    planPriceAlert(candidate([trigger()], { history }), now).skip,
    'daily_cap'
  )
  assert.ok(
    planPriceAlert(candidate([trigger()], { history: history.slice(1) }), now)
      .send
  )
})

test('no price alerts once pushes have gone unanswered for two weeks', () => {
  const unanswered = {
    ...sentAlert(1),
    local_day: '2026-10-15',
    sent_at: '2026-10-15T15:00:00Z',
  }
  const plan = planPriceAlert(
    candidate([trigger()], {
      history: [unanswered],
      last_open_at: '2026-10-14T15:00:00Z',
    }),
    now
  )
  assert.equal(plan.skip, 'stopped')
})

test('a price alert does not use up the daily push', () => {
  const base = pushCandidateSchema.parse({
    user_id: 'u1',
    timezone: 'America/New_York',
    streak: 0,
    last_open_date: today,
    last_open_at: '2026-11-02T13:00:00Z',
    tokens: [{ token: 't', platform: 'ios' }],
    history: [sentAlert(2)],
    gifts: {
      count: 1,
      latest_id: 'g1',
      latest_at: '2026-11-02T08:00:00Z',
    },
    game_moves: [],
    payouts: [],
    week_start: '2026-11-02T05:00:00Z',
    weekly_gain: null,
    weekly_gain_prev: null,
    passed_by: [],
  })
  assert.equal(planPush(base, now).send?.kind, 'gift')
  const regular = { ...sentAlert(2), kind: 'gift' as const }
  assert.equal(
    planPush({ ...base, history: [regular] }, now).skip,
    'already_sent_today'
  )
})

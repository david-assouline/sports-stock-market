import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  PAUSED_COPY,
  gameResultCopy,
  isQuietHour,
  localClock,
  payoutCopy,
  planPush,
  pushCandidateSchema,
} from '../../src/lib/services/push-notification-plan.ts'
import {
  EXPO_PUSH_URL,
  EXPO_RECEIPTS_URL,
  sendExpoPush,
} from '../../src/lib/services/expo-push.ts'
import { runPushNotifications } from '../../src/lib/services/push-notifications.ts'

const TZ = 'America/Toronto'
// 2026-10-27 is EDT (UTC-4): 16:30Z = 12:30 local, 23:30Z = 19:30 local.
const NOON = new Date('2026-10-27T16:30:00Z')
const EVENING = new Date('2026-10-27T23:30:00Z')
const LATE = new Date('2026-10-28T02:30:00Z') // 22:30 local
const EARLY = new Date('2026-10-27T11:30:00Z') // 07:30 local
const ago = (now, hours) =>
  new Date(now.getTime() - hours * 3600e3).toISOString()

const move = (over = {}) => ({
  team_id: 'dodgers',
  team_name: 'Dodgers',
  full_name: 'Los Angeles Dodgers',
  sport: 'MLB',
  game_id: 'g1',
  commence_time: '2026-10-27T00:10:00Z',
  team_score: 5,
  opponent_score: 3,
  opponent_name: 'Padres',
  quantity: 4,
  price_before: 10,
  price_now: 11.2,
  ...over,
})

function candidate(over = {}) {
  return {
    user_id: 'u1',
    timezone: TZ,
    streak: 0,
    last_open_date: '2026-10-27',
    last_open_at: ago(NOON, 2),
    tokens: [{ token: 'ExponentPushToken[aaa]', platform: 'ios' }],
    history: [],
    gifts: { count: 0, latest_id: null, latest_at: null },
    game_moves: [],
    payouts: [],
    week_start: '2026-10-26T04:00:00+00:00',
    weekly_gain: 2,
    weekly_gain_prev: 1,
    passed_by: [],
    ...over,
  }
}

const giftWaiting = (now, hours = 4) => ({
  count: 1,
  latest_id: 'gift-1',
  latest_at: ago(now, hours),
})
const passer = {
  user_id: 'sam',
  username: 'sam',
  gain_now: 4.25,
  gain_prev: 0.5,
}
const sent = (over) => ({
  id: over.id ?? 'p',
  kind: 'gift',
  ref: null,
  status: 'sent',
  opened_at: null,
  ...over,
})

// ---------------------------------------------------------------------------
// Local time and quiet hours
// ---------------------------------------------------------------------------

test('local clock follows the player timezone and quiet hours are 22:00–08:00', () => {
  assert.deepEqual(localClock(NOON, TZ), { date: '2026-10-27', hour: 12 })
  assert.deepEqual(localClock(LATE, TZ), { date: '2026-10-27', hour: 22 })
  assert.deepEqual(localClock(LATE, 'Asia/Tokyo'), {
    date: '2026-10-28',
    hour: 11,
  })
  for (const hour of [22, 23, 0, 3, 7]) assert.equal(isQuietHour(hour), true)
  for (const hour of [8, 12, 18, 21]) assert.equal(isQuietHour(hour), false)
})

test('quiet hours block every kind, including at 07:xx and 22:xx local', () => {
  const c = candidate({ game_moves: [move()] })
  assert.equal(planPush(c, LATE).skip, 'quiet_hours')
  assert.equal(planPush(c, EARLY).skip, 'quiet_hours')
  assert.equal(planPush(c, NOON).send?.kind, 'game_result')
})

test('an invalid or missing timezone falls back instead of throwing', () => {
  const plan = planPush(
    candidate({ timezone: 'Not/AZone', game_moves: [move()] }),
    NOON
  )
  assert.equal(plan.send?.timezone, 'America/New_York')
  assert.equal(
    planPush(candidate({ timezone: null }), NOON).skip,
    'nothing_to_send'
  )
})

// ---------------------------------------------------------------------------
// Selection and copy
// ---------------------------------------------------------------------------

test('priority: game result beats gift beats streak beats leaderboard', () => {
  const all = {
    game_moves: [move()],
    gifts: giftWaiting(EVENING),
    streak: 5,
    last_open_date: '2026-10-26',
    last_open_at: ago(EVENING, 26),
    passed_by: [passer],
  }
  assert.equal(planPush(candidate(all), EVENING).send?.kind, 'game_result')
  assert.equal(
    planPush(candidate({ ...all, game_moves: [] }), EVENING).send?.kind,
    'gift'
  )
  assert.equal(
    planPush(
      candidate({
        ...all,
        game_moves: [],
        gifts: { count: 0, latest_id: null, latest_at: null },
      }),
      EVENING
    ).send?.kind,
    'streak'
  )
  const leaderboard = planPush(candidate({ passed_by: [passer] }), EVENING).send
  assert.equal(leaderboard?.kind, 'leaderboard')
  assert.equal(leaderboard?.data.path, '/ranks')
})

const payout = (over = {}) => ({
  payout_id: 'p1',
  sport: 'MLB',
  champion_name: 'Brewers',
  champion_shares: 3,
  amount: 300,
  retired_teams: ['Rays'],
  ...over,
})

test('championship payout outranks everything and goes once per payout', () => {
  const all = {
    payouts: [payout()],
    game_moves: [move()],
    gifts: giftWaiting(EVENING),
    passed_by: [passer],
  }
  const sent = planPush(candidate(all), EVENING).send
  assert.equal(sent?.kind, 'payout')
  assert.equal(sent?.ref, 'payout:p1')
  // The payout opens that season's Wrapped.
  assert.equal(sent?.data.path, '/wrapped/p1')
  const history = [
    {
      id: 'h1',
      kind: 'payout',
      ref: 'payout:p1',
      status: 'sent',
      local_day: '2026-10-26',
      sent_at: ago(EVENING, 30),
      opened_at: null,
    },
  ]
  assert.equal(
    planPush(candidate({ ...all, history }), EVENING).send?.kind,
    'game_result'
  )
  // Quiet hours and the daily cap still hold.
  assert.equal(planPush(candidate(all), LATE).skip, 'quiet_hours')
  // Candidates from before the payouts field existed still parse.
  const { payouts: _omitted, ...legacy } = candidate()
  assert.deepEqual(pushCandidateSchema.parse(legacy).payouts, [])
})

test('payout copy: winners hear the amount, everyone else the retirement', () => {
  assert.equal(
    payoutCopy(payout()),
    'The Brewers won the championship. Your 3 shares paid out 300 SC.'
  )
  assert.equal(
    payoutCopy(payout({ champion_shares: 1, amount: 100 })),
    'The Brewers won the championship. Your 1 share paid out 100 SC.'
  )
  assert.equal(
    payoutCopy(payout({ champion_shares: 0, amount: 0 })),
    'The Brewers won the championship. Baseball season is over, so your Rays shares were retired.'
  )
  assert.equal(
    payoutCopy(
      payout({ champion_shares: 0, amount: 0, retired_teams: ['Rays', 'Cubs'] })
    ),
    'The Brewers won the championship. Baseball season is over, so your baseball shares were retired.'
  )
})

test('game result applies the 0.50 SC mover floor to the current price', () => {
  const collapse = move({ price_before: 0.52, price_now: 0.23 })
  assert.equal(
    planPush(candidate({ game_moves: [collapse] }), NOON).skip,
    'nothing_to_send'
  )
  const atFloor = move({ price_before: 0.44, price_now: 0.5 })
  assert.equal(
    planPush(candidate({ game_moves: [atFloor] }), NOON).send?.kind,
    'game_result'
  )
})

test('game result needs a 5%+ move, picks the biggest, and skips already-sent games', () => {
  const small = move({ team_id: 'a', price_now: 10.4 }) // +4%
  assert.equal(
    planPush(candidate({ game_moves: [small] }), NOON).skip,
    'nothing_to_send'
  )
  const exact = move({ team_id: 'b', price_now: 9.5 }) // −5%
  assert.equal(
    planPush(candidate({ game_moves: [exact] }), NOON).send?.ref,
    'game:g1:b'
  )

  const big = move({ team_id: 'c', game_id: 'g2', price_now: 13 })
  const plan = planPush(candidate({ game_moves: [small, exact, big] }), NOON)
  assert.equal(plan.send?.ref, 'game:g2:c')
  assert.equal(plan.send?.data.path, '/team/c')

  const already = candidate({
    game_moves: [big],
    history: [
      sent({
        kind: 'game_result',
        ref: 'game:g2:c',
        local_day: '2026-10-26',
        sent_at: ago(NOON, 20),
      }),
    ],
    last_open_at: ago(NOON, 1),
  })
  assert.equal(planPush(already, NOON).skip, 'nothing_to_send')
})

test('game result copy: wins, neutral losses, ties, singular share', () => {
  assert.equal(
    gameResultCopy(move()),
    'Dodgers won 5–3. Your 4 shares are up 12%.'
  )
  assert.equal(
    gameResultCopy(move({ team_score: 2, opponent_score: 6, price_now: 9.2 })),
    'Final: Padres 6, Dodgers 2. Your 4 shares are down 8%.'
  )
  assert.equal(
    gameResultCopy(
      move({ team_score: 20, opponent_score: 20, quantity: 1, price_now: 10.6 })
    ),
    'Dodgers and Padres tied 20–20. Your 1 share is up 6%.'
  )
  assert.equal(
    gameResultCopy(move({ quantity: 2.5 })),
    'Dodgers won 5–3. Your 2.5 shares are up 12%.'
  )
})

test('gift reminder waits 3 hours after the newest gift and fires once per gift', () => {
  assert.equal(
    planPush(candidate({ gifts: giftWaiting(NOON, 1) }), NOON).skip,
    'nothing_to_send'
  )
  const plan = planPush(
    candidate({ gifts: { ...giftWaiting(NOON), count: 3 } }),
    NOON
  )
  assert.equal(plan.send?.kind, 'gift')
  assert.equal(
    plan.send?.body,
    'You have 3 gifts waiting. Open them to see which teams you got.'
  )
  assert.equal(
    planPush(candidate({ gifts: giftWaiting(NOON) }), NOON).send?.body,
    'Your gift is waiting. Open it to see which team you got.'
  )
  const reminded = candidate({
    gifts: giftWaiting(NOON),
    history: [
      sent({
        ref: 'gift:gift-1',
        local_day: '2026-10-25',
        sent_at: ago(NOON, 50),
      }),
    ],
  })
  assert.equal(planPush(reminded, NOON).skip, 'nothing_to_send')
})

test('streak reminder: 3+ days, last opened yesterday, local evening only', () => {
  const atRisk = {
    streak: 3,
    last_open_date: '2026-10-26',
    last_open_at: ago(EVENING, 30),
  }
  const plan = planPush(candidate(atRisk), EVENING)
  assert.equal(plan.send?.kind, 'streak')
  assert.equal(
    plan.send?.body,
    "You're on a 3-day streak. Open the app tonight to make it 4."
  )
  assert.equal(planPush(candidate(atRisk), NOON).skip, 'nothing_to_send')
  assert.equal(
    planPush(candidate({ ...atRisk, streak: 2 }), EVENING).skip,
    'nothing_to_send'
  )
  assert.equal(
    planPush(candidate({ ...atRisk, last_open_date: '2026-10-27' }), EVENING)
      .skip,
    'nothing_to_send'
  )
  assert.equal(
    planPush(candidate({ ...atRisk, last_open_date: '2026-10-25' }), EVENING)
      .skip,
    'nothing_to_send'
  )
  // A streak freeze covers tonight, so there is nothing to save.
  assert.equal(
    planPush(candidate({ ...atRisk, freezes: 1 }), EVENING).skip,
    'nothing_to_send'
  )
})

test('leaderboard: only a real pass this week, once per player per week', () => {
  const plan = planPush(candidate({ passed_by: [passer] }), NOON)
  assert.equal(
    plan.send?.body,
    "sam moved past you on this week's leaderboard: +4.3% to your +2.0%."
  )
  assert.equal(plan.send?.ref, 'leaderboard:2026-10-26:sam')
  // Was already ahead at the last snapshot: not a pass.
  assert.equal(
    planPush(candidate({ passed_by: [{ ...passer, gain_prev: 1.5 }] }), NOON)
      .skip,
    'nothing_to_send'
  )
  const told = candidate({
    passed_by: [passer],
    history: [
      sent({
        kind: 'leaderboard',
        ref: 'leaderboard:2026-10-26:sam',
        local_day: '2026-10-26',
        sent_at: ago(NOON, 24),
      }),
    ],
  })
  assert.equal(planPush(told, NOON).skip, 'nothing_to_send')
  assert.match(
    planPush(
      candidate({
        weekly_gain: -3,
        weekly_gain_prev: 1,
        passed_by: [{ ...passer, gain_now: -1.04 }],
      }),
      NOON
    ).send?.body ?? '',
    /−1\.0% to your −3\.0%/
  )
})

// ---------------------------------------------------------------------------
// Daily cap and stop rule
// ---------------------------------------------------------------------------

test('one push per local day, whatever its kind or outcome', () => {
  for (const status of ['sent', 'failed', 'pending']) {
    const c = candidate({
      game_moves: [move()],
      history: [
        sent({ status, local_day: '2026-10-27', sent_at: ago(NOON, 3) }),
      ],
    })
    assert.equal(planPush(c, NOON).skip, 'already_sent_today')
  }
  // Yesterday's push (local) doesn't count, even if under 24 hours ago.
  const c = candidate({
    game_moves: [move()],
    history: [sent({ local_day: '2026-10-26', sent_at: ago(NOON, 16) })],
  })
  assert.equal(planPush(c, NOON).send?.kind, 'game_result')
})

test('stop rule: 14 days unanswered sends one final push, then silence until an open', () => {
  const lastOpen = ago(NOON, 24 * 20)
  const history = [
    sent({ id: 'a', local_day: '2026-10-12', sent_at: ago(NOON, 24 * 14 + 1) }),
    sent({ id: 'b', local_day: '2026-10-20', sent_at: ago(NOON, 24 * 7) }),
  ]
  const due = planPush(
    candidate({ last_open_at: lastOpen, history, game_moves: [move()] }),
    NOON
  )
  assert.equal(due.send?.kind, 'paused')
  assert.equal(due.send?.body, PAUSED_COPY)
  assert.equal(
    due.send?.body,
    "We'll stop these for now. Your teams will be right here when you're back."
  )

  // Just under 14 days: carry on normally.
  const notYet = planPush(
    candidate({
      last_open_at: lastOpen,
      history: [
        sent({ local_day: '2026-10-13', sent_at: ago(NOON, 24 * 14 - 1) }),
      ],
      game_moves: [move()],
    }),
    NOON
  )
  assert.equal(notYet.send?.kind, 'game_result')

  // Failed pushes don't start the clock.
  const failedOnly = planPush(
    candidate({
      last_open_at: lastOpen,
      history: [
        sent({
          status: 'failed',
          local_day: '2026-10-12',
          sent_at: ago(NOON, 24 * 15),
        }),
      ],
    }),
    NOON
  )
  assert.equal(failedOnly.skip, 'nothing_to_send')

  // The final push respects quiet hours too.
  assert.equal(
    planPush(candidate({ last_open_at: lastOpen, history }), LATE).skip,
    'quiet_hours'
  )

  // After the final push: nothing, even with news.
  const stopped = candidate({
    last_open_at: lastOpen,
    history: [
      ...history,
      sent({
        id: 'c',
        kind: 'paused',
        local_day: '2026-10-26',
        sent_at: ago(NOON, 24),
      }),
    ],
    game_moves: [move()],
    gifts: giftWaiting(NOON),
  })
  assert.equal(planPush(stopped, NOON).skip, 'stopped')

  // Opening the app after the final push resumes normal pushes.
  const reopened = { ...stopped, last_open_at: ago(NOON, 2) }
  assert.equal(planPush(reopened, NOON).send?.kind, 'game_result')
})

// ---------------------------------------------------------------------------
// Copy rules
// ---------------------------------------------------------------------------

test('copy never uses currency, cash wording, league names or guilt', () => {
  const bodies = [
    gameResultCopy(move()),
    gameResultCopy(move({ team_score: 1, opponent_score: 2, price_now: 5 })),
    planPush(candidate({ gifts: giftWaiting(NOON) }), NOON).send?.body,
    planPush(
      candidate({
        streak: 9,
        last_open_date: '2026-10-26',
        last_open_at: ago(EVENING, 30),
      }),
      EVENING
    ).send?.body,
    planPush(candidate({ passed_by: [passer] }), NOON).send?.body,
    PAUSED_COPY,
    payoutCopy(payout()),
    payoutCopy(payout({ champion_shares: 0, amount: 0 })),
  ]
  for (const body of bodies) {
    assert.ok(body)
    assert.doesNotMatch(body, /\$|USD|dollar|cash|real money|play money/i)
    assert.doesNotMatch(body, /\b(NFL|NBA|NHL|MLB)\b/)
    assert.doesNotMatch(
      body,
      /miss(ed|ing) you|don't lose|lose your|losing your|forgot|before it's too late|!/i
    )
  }
})

// ---------------------------------------------------------------------------
// Expo sender
// ---------------------------------------------------------------------------

function fakeExpo({
  sendStatus = 200,
  unregistered = new Set(),
  receipts = {},
} = {}) {
  const calls = []
  const fetch = async (url, init) => {
    const body = JSON.parse(init.body)
    calls.push({ url, body, headers: init.headers })
    if (url === EXPO_PUSH_URL) {
      if (sendStatus !== 200)
        return new Response('nope', { status: sendStatus })
      return Response.json({
        data: body.map((m, i) =>
          unregistered.has(m.to)
            ? {
                status: 'error',
                message: 'gone',
                details: { error: 'DeviceNotRegistered' },
              }
            : { status: 'ok', id: `ticket-${calls.length}-${i}` }
        ),
      })
    }
    if (url === EXPO_RECEIPTS_URL)
      return Response.json({
        data: Object.fromEntries(
          body.ids.filter((id) => receipts[id]).map((id) => [id, receipts[id]])
        ),
      })
    throw new Error(`unexpected ${url}`)
  }
  return { fetch, calls }
}

test('sender batches 100 per request and maps tickets back in order', async () => {
  const expo = fakeExpo({ unregistered: new Set(['ExponentPushToken[t150]']) })
  const messages = Array.from({ length: 250 }, (_, i) => ({
    to: `ExponentPushToken[t${i}]`,
    body: 'x',
  }))
  const tickets = await sendExpoPush(messages, {
    fetch: expo.fetch,
    accessToken: 'tok',
  })
  assert.deepEqual(
    expo.calls.map((c) => c.body.length),
    [100, 100, 50]
  )
  assert.equal(expo.calls[0].headers.Authorization, 'Bearer tok')
  assert.equal(tickets.length, 250)
  assert.equal(tickets[150].error, 'DeviceNotRegistered')
  assert.equal(tickets[150].token, 'ExponentPushToken[t150]')
  assert.equal(tickets[149].status, 'ok')
})

test('sender turns a failed request into RequestFailed tickets instead of throwing', async () => {
  const expo = fakeExpo({ sendStatus: 503 })
  const tickets = await sendExpoPush(
    [{ to: 'ExponentPushToken[a]', body: 'x' }],
    { fetch: expo.fetch }
  )
  assert.deepEqual(tickets, [
    { token: 'ExponentPushToken[a]', status: 'error', error: 'RequestFailed' },
  ])
})

// ---------------------------------------------------------------------------
// Full run with an in-memory store
// ---------------------------------------------------------------------------

function memoryStore(
  candidates,
  { existingToday = new Set(), awaiting = [] } = {}
) {
  const log = []
  const results = new Map()
  const receipts = new Map()
  const deleted = []
  const pages = []
  return {
    log,
    results,
    receipts,
    deleted,
    pages,
    async fetchCandidates({ after, limit, allPlayers }) {
      pages.push({ after, allPlayers })
      const rest = candidates.filter((c) => after === null || c.user_id > after)
      return rest.slice(0, limit)
    },
    async claim(row) {
      if (existingToday.has(row.user_id)) return null
      log.push(row)
      return `push-${row.user_id}`
    },
    async recordResult(id, result) {
      results.set(id, result)
    },
    async deleteTokens(tokens) {
      deleted.push(...tokens)
    },
    async awaitingReceipts() {
      return awaiting
    },
    receiptErrors: new Map(),
    async recordReceipts(id, status, _checkedAt, errors) {
      receipts.set(id, status)
      this.receiptErrors.set(id, errors)
    },
  }
}

test('dry run reports who would get what and never writes or calls Expo', async () => {
  const store = memoryStore([
    candidate({ user_id: 'u1', game_moves: [move()] }),
    candidate({ user_id: 'u2', tokens: [] }),
    candidate({ user_id: 'u3' }),
    { user_id: 'u4', broken: true },
  ])
  const summary = await runPushNotifications({
    now: NOON,
    dryRun: true,
    store,
    expo: { fetch: async () => assert.fail('dry run must not call Expo') },
  })
  assert.equal(store.log.length, 0)
  assert.equal(summary.dryRun, true)
  assert.equal(summary.evaluated, 3)
  assert.equal(summary.invalidCandidates, 1)
  assert.equal(summary.skipped.no_device, 1)
  assert.equal(summary.skipped.nothing_to_send, 1)
  assert.deepEqual(summary.pushes, [
    {
      userId: 'u1',
      kind: 'game_result',
      body: 'Dodgers won 5–3. Your 4 shares are up 12%.',
      localTime: '2026-10-27 12:00',
      timezone: TZ,
      devices: 1,
    },
  ])
})

test('allPlayers is ignored outside dry run', async () => {
  const store = memoryStore([])
  await runPushNotifications({
    now: NOON,
    allPlayers: true,
    store,
    expo: fakeExpo(),
  })
  assert.equal(store.pages[0].allPlayers, false)
})

test('live run claims, sends, records tickets and drops unregistered devices', async () => {
  const many = Array.from({ length: 205 }, (_, i) =>
    candidate({
      user_id: `p${String(i).padStart(3, '0')}`,
      game_moves: [move()],
    })
  )
  many[0].tokens.push({ token: 'ExponentPushToken[gone]', platform: 'android' })
  many[1].tokens = [{ token: 'ExponentPushToken[gone2]', platform: 'ios' }]
  const store = memoryStore(many, {
    existingToday: new Set(['p002']),
    awaiting: [
      {
        id: 'old-1',
        tickets: [
          { token: 'ExponentPushToken[r1]', status: 'ok', id: 'rcpt-1' },
        ],
      },
      {
        id: 'old-2',
        tickets: [
          { token: 'ExponentPushToken[r2]', status: 'ok', id: 'rcpt-2' },
        ],
      },
      {
        id: 'old-3',
        tickets: [
          { token: 'ExponentPushToken[r3]', status: 'ok', id: 'rcpt-pending' },
        ],
      },
    ],
  })
  const expo = fakeExpo({
    unregistered: new Set([
      'ExponentPushToken[gone]',
      'ExponentPushToken[gone2]',
    ]),
    receipts: {
      'rcpt-1': { status: 'ok' },
      'rcpt-2': { status: 'error', details: { error: 'DeviceNotRegistered' } },
    },
  })
  const summary = await runPushNotifications({
    now: NOON,
    store,
    expo: { fetch: expo.fetch },
  })

  // Candidates were paged (200 + 5).
  assert.deepEqual(
    store.pages.map((p) => p.after),
    [null, 'p199']
  )
  assert.equal(summary.evaluated, 205)
  assert.equal(summary.skipped.already_sent_today, 1)
  assert.equal(store.log.length, 204)
  assert.equal(summary.sent, 203)
  assert.equal(summary.failed, 1)

  const sendCalls = expo.calls.filter((c) => c.url === EXPO_PUSH_URL)
  assert.deepEqual(
    sendCalls.map((c) => c.body.length),
    [100, 100, 5]
  )
  const first = sendCalls[0].body[0]
  assert.equal(first.data.pushId, 'push-p000')
  assert.equal(first.data.kind, 'game_result')

  assert.equal(store.results.get('push-p000').ticket_status, 'partial')
  assert.equal(store.results.get('push-p000').status, 'sent')
  assert.equal(store.results.get('push-p001').status, 'failed')
  assert.equal(store.results.get('push-p001').error, 'DeviceNotRegistered')

  assert.equal(store.receipts.get('old-1'), 'ok')
  assert.equal(store.receipts.get('old-2'), 'error')
  assert.equal(store.receipts.has('old-3'), false) // not ready; retried next run
  assert.equal(summary.receiptsChecked, 2)
  // Error codes are kept so a broken delivery path is visible.
  assert.deepEqual(store.receiptErrors.get('old-1'), [])
  assert.deepEqual(store.receiptErrors.get('old-2'), ['DeviceNotRegistered'])
  assert.deepEqual(summary.receiptErrors, { DeviceNotRegistered: 1 })
  assert.deepEqual(
    [...store.deleted].sort(),
    [
      'ExponentPushToken[gone2]',
      'ExponentPushToken[gone]',
      'ExponentPushToken[r2]',
    ].sort()
  )
  assert.equal(summary.tokensRemoved, 3)
})

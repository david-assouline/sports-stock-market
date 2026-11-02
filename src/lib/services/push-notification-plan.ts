/**
 * PUSH NOTIFICATION PLANNER (pure)
 *
 * Decides, for one player at one moment, whether to send a push and which
 * one. No I/O, so selection, caps, quiet hours and the stop rule are unit
 * tested directly. The send-notifications cron feeds it rows from
 * get_push_candidates() and acts on the result.
 *
 * Rules
 * - At most one push per player per local calendar day (any kind, any outcome),
 *   except price alerts, which have their own cap (price-alert-plan.ts).
 * - Never between 22:00 and 08:00 in the player's timezone.
 * - Priority: championship payout settled in the last 7 days > a sport the
 *   player asked about is back from its off-season > game result
 *   that moved a held team 5%+ (current price at least 0.50 SC) > last week's
 *   recap (Monday or Tuesday from 9:00, once a week, if the week moved) > gift
 *   waiting > a friend's head-to-head challenge > streak at risk (local evening) > followed player passed you
 *   this week.
 * - Stop rule: once pushes have gone unanswered for 14 days (no app open since
 *   the first of them), send one "We'll stop these for now." and then nothing
 *   until the player opens the app again.
 * - Kinds the player switched off in the app (`muted`) are never sent.
 * - A kind whose last 4 pushes in 30 days all went unopened rests until the
 *   newest of them is 14 days old, and the next kind in line goes instead.
 *   Payouts never rest.
 */

import { formatCoinsText, sportName } from '@sporty/brand'
import { z } from 'zod'

export const DEFAULT_TIMEZONE = 'America/New_York'
export const QUIET_START_HOUR = 22
export const QUIET_END_HOUR = 8
export const STREAK_EVENING_START_HOUR = 18
export const MIN_STREAK = 3
export const GAME_MOVE_THRESHOLD = 0.05
// Same floor as Trending and Home movers (CLAUDE.md brand rules): sub-0.50
// teams swing double digits on a cent or two. Exactly 0.50 is eligible.
export const MOVER_PRICE_FLOOR = 0.5
export const GIFT_REMINDER_DELAY_MS = 3 * 60 * 60 * 1000
export const STOP_AFTER_DAYS = 14
export const RECAP_START_HOUR = 9
export const REST_AFTER_UNOPENED = 4
export const REST_WINDOW_DAYS = 30
export const REST_DAYS = 14
/** The app's weekly recap screen. */
export const RECAP_PATH = '/recap'
/** The app's Season Wrapped for one payout (apps since 2026-11-02). */
export const wrappedPath = (payoutId: string) => `/wrapped/${payoutId}`

const DAY_MS = 24 * 60 * 60 * 1000

export const pushKinds = [
  'game_result',
  'gift',
  'streak',
  'leaderboard',
  'paused',
  'payout',
  'price_alert',
  'recap',
  'season_open',
  'duel',
] as const
export type PushKind = (typeof pushKinds)[number]

const num = z.coerce.number().finite()

export const historySchema = z.object({
  id: z.string(),
  kind: z.enum(pushKinds),
  ref: z.string().nullable(),
  status: z.enum(['pending', 'sent', 'failed']),
  local_day: z.string(),
  sent_at: z.string(),
  opened_at: z.string().nullable(),
})

const gameMoveSchema = z.object({
  team_id: z.string(),
  team_name: z.string(),
  full_name: z.string(),
  sport: z.string(),
  game_id: z.string(),
  commence_time: z.string(),
  team_score: num,
  opponent_score: num,
  opponent_name: z.string(),
  quantity: num,
  price_before: num,
  price_now: num,
})

const payoutSchema = z.object({
  payout_id: z.string(),
  sport: z.string(),
  champion_name: z.string(),
  champion_shares: num,
  amount: num,
  retired_teams: z.array(z.string()),
})

const seasonOpenSchema = z.object({
  sport: z.string(),
  reopened_at: z.string(),
})

const duelInviteSchema = z.object({
  id: z.string(),
  challenger: z.string(),
})

const passerSchema = z.object({
  user_id: z.string(),
  username: z.string(),
  gain_now: num,
  gain_prev: num,
})

export const pushCandidateSchema = z.object({
  user_id: z.string(),
  /** Kinds switched off in the app's notification settings. */
  muted: z
    .array(z.string())
    .nullable()
    .default([])
    .transform((v) => v ?? []),
  timezone: z.string().nullable(),
  streak: num,
  /** Streak freezes held; a freeze covers tonight, so no streak push. */
  freezes: num.default(0),
  last_open_date: z.string().nullable(),
  last_open_at: z.string().nullable(),
  tokens: z.array(
    z.object({ token: z.string(), platform: z.enum(['ios', 'android']) })
  ),
  history: z.array(historySchema),
  gifts: z.object({
    count: num,
    latest_id: z.string().nullable(),
    latest_at: z.string().nullable(),
  }),
  game_moves: z.array(gameMoveSchema),
  payouts: z.array(payoutSchema).default([]),
  /** Sports back from the off-season that the player asked to hear about. */
  season_opens: z.array(seasonOpenSchema).default([]),
  /** Head-to-head challenges waiting on the player's answer. */
  duel_invites: z.array(duelInviteSchema).default([]),
  week_start: z.string(),
  weekly_gain: num.nullable(),
  weekly_gain_prev: num.nullable(),
  passed_by: z.array(passerSchema),
  /** Last full week's values, once this Monday's snapshot exists. */
  recap: z
    .object({ week: z.string(), start_value: num, end_value: num })
    .nullable()
    .default(null),
})

export type PushCandidate = z.infer<typeof pushCandidateSchema>
export type PushHistoryItem = z.infer<typeof historySchema>
export type GameMove = z.infer<typeof gameMoveSchema>
export type SeasonPayout = z.infer<typeof payoutSchema>

export interface PushDecision {
  userId: string
  kind: PushKind
  ref: string
  body: string
  /** Delivered as notification data; the sender adds pushId. */
  data: { kind: PushKind; path: string; teamId?: string; playerId?: string }
  localDay: string
  localHour: number
  timezone: string
}

export type SkipReason =
  'stopped' | 'already_sent_today' | 'quiet_hours' | 'nothing_to_send'

export type PushPlan =
  | { send: PushDecision; skip?: undefined }
  | { skip: SkipReason; send?: undefined }

// ---------------------------------------------------------------------------
// Local time
// ---------------------------------------------------------------------------

export function resolveTimezone(timezone: string | null | undefined) {
  if (!timezone) return DEFAULT_TIMEZONE
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone })
    return timezone
  } catch {
    return DEFAULT_TIMEZONE
  }
}

/** The player's calendar date (YYYY-MM-DD) and hour (0–23) at `now`. */
export function localClock(now: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    hour: Number(get('hour')) % 24,
  }
}

export function previousDate(isoDate: string) {
  const d = new Date(`${isoDate}T12:00:00Z`)
  return new Date(d.getTime() - DAY_MS).toISOString().slice(0, 10)
}

export function isQuietHour(hour: number) {
  return hour >= QUIET_START_HOUR || hour < QUIET_END_HOUR
}

// ---------------------------------------------------------------------------
// Copy (sports-desk voice; Sporty Coins only; team names, never leagues)
// ---------------------------------------------------------------------------

const quantityFormat = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
})

function sharesPhrase(quantity: number) {
  return quantity === 1
    ? 'Your 1 share is'
    : `Your ${quantityFormat.format(quantity)} shares are`
}

export function priceChange(
  move: Pick<GameMove, 'price_before' | 'price_now'>
) {
  return move.price_before > 0
    ? (move.price_now - move.price_before) / move.price_before
    : 0
}

export function gameResultCopy(move: GameMove) {
  const change = priceChange(move)
  const pct = Math.round(Math.abs(change) * 100)
  const tail = `${sharesPhrase(move.quantity)} ${change >= 0 ? 'up' : 'down'} ${pct}%.`
  const us = move.team_score
  const them = move.opponent_score
  if (us > them) return `${move.team_name} won ${us}–${them}. ${tail}`
  if (us < them)
    return `Final: ${move.opponent_name} ${them}, ${move.team_name} ${us}. ${tail}`
  return `${move.team_name} and ${move.opponent_name} tied ${us}–${them}. ${tail}`
}

export function payoutCopy(payout: SeasonPayout) {
  const won = `The ${payout.champion_name} won the championship.`
  if (payout.champion_shares > 0) {
    const shares =
      payout.champion_shares === 1
        ? 'Your 1 share'
        : `Your ${quantityFormat.format(payout.champion_shares)} shares`
    return `${won} ${shares} paid out ${formatCoinsText(payout.amount)}.`
  }
  const sport = sportName(payout.sport)
  const retired =
    payout.retired_teams.length === 1
      ? `your ${payout.retired_teams[0]} shares were retired`
      : `your ${sport.toLowerCase()} shares were retired`
  return `${won} ${sport} season is over, so ${retired}.`
}

export function seasonOpenCopy(sport: string) {
  return `${sportName(sport)} is back. Pick your teams before the first game.`
}

export function duelCopy(challenger: string) {
  return `${challenger} challenged you to a head-to-head this week. Biggest % gain wins.`
}

export function giftCopy(count: number) {
  return count > 1
    ? `You have ${count} gifts waiting. Open them to see which teams you got.`
    : 'Your gift is waiting. Open it to see which team you got.'
}

export function streakCopy(streak: number) {
  return `You're on a ${streak}-day streak. Open the app tonight to make it ${streak + 1}.`
}

function signedPct(value: number) {
  const fixed = Math.abs(value).toFixed(1)
  return value < 0 ? `−${fixed}%` : `+${fixed}%`
}

export function leaderboardCopy(name: string, theirs: number, mine: number) {
  return `${name} moved past you on this week's leaderboard: ${signedPct(theirs)} to your ${signedPct(mine)}.`
}

/** Last week's change in percent, or null without an opening value. */
export function recapChangePct(startValue: number, endValue: number) {
  return startValue > 0 ? ((endValue - startValue) / startValue) * 100 : null
}

export function recapCopy(startValue: number, endValue: number) {
  const change = endValue - startValue
  const pct = recapChangePct(startValue, endValue) ?? 0
  const coins = formatCoinsText(Math.abs(change), { decimals: 2 })
  return `Your week: ${signedPct(pct)} (${change < 0 ? '−' : '+'}${coins}). See how your teams did.`
}

/** Monday or Tuesday in the player's calendar. */
function earlyInWeek(isoDate: string) {
  const day = new Date(`${isoDate}T12:00:00Z`).getUTCDay()
  return day === 1 || day === 2
}

export const PAUSED_COPY =
  "We'll stop these for now. Your teams will be right here when you're back."

// ---------------------------------------------------------------------------
// Selection
// ---------------------------------------------------------------------------

const time = (iso: string | null | undefined) =>
  iso ? Date.parse(iso) : Number.NaN

type StopRuleInput = Pick<PushCandidate, 'history' | 'last_open_at'>

/** Sent pushes the player has not answered with an app open. */
export function unansweredPushes(candidate: StopRuleInput) {
  const lastOpen = time(candidate.last_open_at)
  return candidate.history.filter(
    (h) =>
      h.status === 'sent' &&
      (Number.isNaN(lastOpen) || time(h.sent_at) > lastOpen)
  )
}

/** 'stopped' once the final push went out, 'due' when it should go out now. */
export function stopRuleState(candidate: StopRuleInput, now: Date) {
  const unanswered = unansweredPushes(candidate)
  if (unanswered.some((h) => h.kind === 'paused')) return 'stopped' as const
  const first = Math.min(...unanswered.map((h) => time(h.sent_at)))
  if (
    unanswered.length > 0 &&
    now.getTime() - first >= STOP_AFTER_DAYS * DAY_MS
  )
    return 'due' as const
  return 'active' as const
}

function pickGameMove(candidate: PushCandidate, refs: Set<string>) {
  return candidate.game_moves
    .filter(
      (m) =>
        m.price_before > 0 &&
        m.price_now >= MOVER_PRICE_FLOOR &&
        m.quantity > 0 &&
        Math.abs(priceChange(m)) >= GAME_MOVE_THRESHOLD &&
        !refs.has(gameRef(m))
    )
    .sort(
      (a, b) =>
        Math.abs(priceChange(b)) - Math.abs(priceChange(a)) ||
        a.team_id.localeCompare(b.team_id)
    )[0]
}

const gameRef = (m: GameMove) => `game:${m.game_id}:${m.team_id}`

/**
 * A kind the player keeps ignoring: its last few pushes in the window all
 * went unopened, and the newest of them is still recent.
 */
export function isResting(
  kind: PushKind,
  history: PushHistoryItem[],
  now: Date
) {
  if (kind === 'payout') return false
  const since = now.getTime() - REST_WINDOW_DAYS * DAY_MS
  const sent = history
    .filter(
      (h) => h.kind === kind && h.status === 'sent' && time(h.sent_at) >= since
    )
    .sort((a, b) => time(b.sent_at) - time(a.sent_at))
    .slice(0, REST_AFTER_UNOPENED)
  return (
    sent.length === REST_AFTER_UNOPENED &&
    sent.every((h) => !h.opened_at) &&
    now.getTime() - time(sent[0]?.sent_at) < REST_DAYS * DAY_MS
  )
}

export function planPush(candidate: PushCandidate, now: Date): PushPlan {
  const timezone = resolveTimezone(candidate.timezone)
  const clock = localClock(now, timezone)
  const base = {
    userId: candidate.user_id,
    localDay: clock.date,
    localHour: clock.hour,
    timezone,
  }

  const stop = stopRuleState(candidate, now)
  if (stop === 'stopped') return { skip: 'stopped' }
  if (
    candidate.history.some(
      (h) => h.local_day === clock.date && h.kind !== 'price_alert'
    )
  )
    return { skip: 'already_sent_today' }
  if (isQuietHour(clock.hour)) return { skip: 'quiet_hours' }

  if (stop === 'due')
    return {
      send: {
        ...base,
        kind: 'paused',
        ref: `paused:${clock.date}`,
        body: PAUSED_COPY,
        data: { kind: 'paused', path: '/' },
      },
    }

  const refs = new Set(candidate.history.flatMap((h) => (h.ref ? [h.ref] : [])))
  // Rows from before these fields existed have neither.
  const muted = new Set(candidate.muted ?? [])
  const allowed = (kind: PushKind) =>
    !muted.has(kind) && !isResting(kind, candidate.history, now)

  // 1. A championship payout settled this player's positions.
  const payout = allowed('payout')
    ? candidate.payouts.find((p) => !refs.has(`payout:${p.payout_id}`))
    : undefined
  if (payout)
    return {
      send: {
        ...base,
        kind: 'payout',
        ref: `payout:${payout.payout_id}`,
        body: payoutCopy(payout),
        data: { kind: 'payout', path: wrappedPath(payout.payout_id) },
      },
    }

  // 1b. A sport they asked about is back from the off-season.
  const opened = allowed('season_open')
    ? (candidate.season_opens ?? []).find(
        (o) => !refs.has(`season_open:${o.sport}:${o.reopened_at.slice(0, 10)}`)
      )
    : undefined
  if (opened)
    return {
      send: {
        ...base,
        kind: 'season_open',
        ref: `season_open:${opened.sport}:${opened.reopened_at.slice(0, 10)}`,
        body: seasonOpenCopy(opened.sport),
        data: { kind: 'season_open', path: '/' },
      },
    }

  // 2. A held team's latest game moved its price 5%+.
  const move = allowed('game_result')
    ? pickGameMove(candidate, refs)
    : undefined
  if (move)
    return {
      send: {
        ...base,
        kind: 'game_result',
        ref: gameRef(move),
        body: gameResultCopy(move),
        data: {
          kind: 'game_result',
          path: `/team/${move.team_id}`,
          teamId: move.team_id,
        },
      },
    }

  // 3. Last week's recap, early in the week, once. A week that didn't move
  // (cash only) has nothing to tell.
  const recap = candidate.recap
  const recapPct = recap
    ? recapChangePct(recap.start_value, recap.end_value)
    : null
  if (
    allowed('recap') &&
    recap &&
    recapPct !== null &&
    Math.abs(recapPct) >= 0.05 &&
    earlyInWeek(clock.date) &&
    clock.hour >= RECAP_START_HOUR &&
    !refs.has(`recap:${recap.week}`)
  )
    return {
      send: {
        ...base,
        kind: 'recap',
        ref: `recap:${recap.week}`,
        body: recapCopy(recap.start_value, recap.end_value),
        data: { kind: 'recap', path: RECAP_PATH },
      },
    }

  // 4. A gift is waiting, a few hours after it arrived; once per newest gift.
  const gifts = candidate.gifts
  if (
    allowed('gift') &&
    gifts.count > 0 &&
    gifts.latest_id &&
    now.getTime() - time(gifts.latest_at) >= GIFT_REMINDER_DELAY_MS &&
    !refs.has(`gift:${gifts.latest_id}`)
  )
    return {
      send: {
        ...base,
        kind: 'gift',
        ref: `gift:${gifts.latest_id}`,
        body: giftCopy(gifts.count),
        data: { kind: 'gift', path: '/' },
      },
    }

  // 4b. A friend challenged them to this week's head-to-head.
  const invite = allowed('duel')
    ? (candidate.duel_invites ?? []).find((d) => !refs.has(`duel:${d.id}`))
    : undefined
  if (invite)
    return {
      send: {
        ...base,
        kind: 'duel',
        ref: `duel:${invite.id}`,
        body: duelCopy(invite.challenger),
        data: { kind: 'duel', path: '/ranks' },
      },
    }

  // 5. A 3+ day streak that ends tonight unless they open the app.
  if (
    allowed('streak') &&
    candidate.streak >= MIN_STREAK &&
    !(candidate.freezes > 0) &&
    candidate.last_open_date === previousDate(clock.date) &&
    clock.hour >= STREAK_EVENING_START_HOUR
  )
    return {
      send: {
        ...base,
        kind: 'streak',
        ref: `streak:${clock.date}`,
        body: streakCopy(candidate.streak),
        data: { kind: 'streak', path: '/' },
      },
    }

  // 6. Someone they follow moved ahead of them on this week's leaderboard.
  const mine = candidate.weekly_gain
  const minePrev = candidate.weekly_gain_prev
  const week = candidate.week_start.slice(0, 10)
  if (allowed('leaderboard') && mine !== null && minePrev !== null) {
    const passer = candidate.passed_by.find(
      (p) =>
        p.gain_now > mine &&
        p.gain_prev < minePrev &&
        !refs.has(`leaderboard:${week}:${p.user_id}`)
    )
    if (passer)
      return {
        send: {
          ...base,
          kind: 'leaderboard',
          ref: `leaderboard:${week}:${passer.user_id}`,
          body: leaderboardCopy(passer.username, passer.gain_now, mine),
          data: {
            kind: 'leaderboard',
            path: '/ranks',
            playerId: passer.user_id,
          },
        },
      }
  }

  return { skip: 'nothing_to_send' }
}

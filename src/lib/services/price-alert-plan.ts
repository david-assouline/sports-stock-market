/**
 * PRICE ALERT PLANNER (pure)
 *
 * Decides, for one player at one moment, whether a watched team earns a push:
 * a price alert reached, or a 10%+ move on the day. Price alerts skip the
 * one-push-a-day cap the other kinds share, so they have their own rules:
 * - Never between 22:00 and 08:00 local (they wait for the morning).
 * - At most 3 a local day.
 * - None once pushes have gone unanswered for 14 days (the stop rule).
 * - One push per run, naming the most important team and counting the rest.
 * - Each move alerts once a local day per team; a reached alert is cleared.
 * - Moves need a price of at least 0.50 SC, as for Trending and Home movers.
 */

import { formatCoinsText } from '@sporty/brand'
import { z } from 'zod'
import {
  historySchema,
  isQuietHour,
  localClock,
  MOVER_PRICE_FLOOR,
  resolveTimezone,
  stopRuleState,
} from './push-notification-plan'

export const PRICE_ALERTS_PER_DAY = 3
export const BIG_MOVE = 0.1

const num = z.coerce.number().finite()

const triggerSchema = z.object({
  team_id: z.string(),
  team_name: z.string(),
  price: num,
  prev_price: num.nullable(),
  target_price: num.nullable(),
  target_above: z.boolean().nullable(),
  target_hit: z.boolean(),
  move_alert_day: z.string().nullable(),
})

export const priceAlertCandidateSchema = z.object({
  user_id: z.string(),
  timezone: z.string().nullable(),
  last_open_at: z.string().nullable(),
  tokens: z.array(
    z.object({ token: z.string(), platform: z.enum(['ios', 'android']) })
  ),
  history: z.array(historySchema),
  triggers: z.array(triggerSchema),
})

export type PriceAlertCandidate = z.infer<typeof priceAlertCandidateSchema>
export type PriceAlertTrigger = z.infer<typeof triggerSchema>

export interface PriceAlertDecision {
  userId: string
  ref: string
  body: string
  data: { kind: 'price_alert'; path: string; teamId: string }
  localDay: string
  localHour: number
  timezone: string
  /** Watches whose alert price was reached: cleared once claimed. */
  reachedTeamIds: string[]
  /** Watches alerted for a big move: marked for today once claimed. */
  movedTeamIds: string[]
}

export type PriceAlertSkip =
  'stopped' | 'quiet_hours' | 'daily_cap' | 'nothing_to_send'

export type PriceAlertPlan =
  | { send: PriceAlertDecision; skip?: undefined }
  | { skip: PriceAlertSkip; send?: undefined }

/** The day's move as a fraction, or null without a day-ago price. */
export function dayMove(t: PriceAlertTrigger): number | null {
  return t.prev_price && t.prev_price > 0 ? t.price / t.prev_price - 1 : null
}

export function isBigMove(t: PriceAlertTrigger, today: string): boolean {
  const move = dayMove(t)
  return (
    move !== null &&
    Math.abs(move) >= BIG_MOVE &&
    t.price >= MOVER_PRICE_FLOOR &&
    t.move_alert_day !== today
  )
}

const coins = (value: number) => formatCoinsText(value, { decimals: 2 })

export function reachedCopy(t: PriceAlertTrigger): string {
  const target = t.target_price ?? t.price
  return `${t.team_name}: ${t.target_above ? 'up' : 'down'} to ${coins(t.price)}, past your ${coins(target)} alert.`
}

export function moveCopy(t: PriceAlertTrigger): string {
  const move = dayMove(t) ?? 0
  const pct = Math.round(Math.abs(move) * 100)
  return `${t.team_name}: ${move >= 0 ? 'up' : 'down'} ${pct}% today, to ${coins(t.price)}.`
}

function moreCopy(count: number) {
  if (count === 0) return ''
  return count === 1
    ? ' 1 more watched team moved.'
    : ` ${count} more watched teams moved.`
}

export function planPriceAlert(
  candidate: PriceAlertCandidate,
  now: Date
): PriceAlertPlan {
  const timezone = resolveTimezone(candidate.timezone)
  const clock = localClock(now, timezone)

  if (stopRuleState(candidate, now) !== 'active') return { skip: 'stopped' }
  if (isQuietHour(clock.hour)) return { skip: 'quiet_hours' }
  const sentToday = candidate.history.filter(
    (h) => h.kind === 'price_alert' && h.local_day === clock.date
  ).length
  if (sentToday >= PRICE_ALERTS_PER_DAY) return { skip: 'daily_cap' }

  const reached = candidate.triggers.filter((t) => t.target_hit)
  const moved = candidate.triggers
    .filter((t) => !t.target_hit && isBigMove(t, clock.date))
    .sort(
      (a, b) =>
        Math.abs(dayMove(b) ?? 0) - Math.abs(dayMove(a) ?? 0) ||
        a.team_id.localeCompare(b.team_id)
    )
  // An alert the player set beats a move they didn't ask about.
  const lead = reached[0] ?? moved[0]
  if (!lead) return { skip: 'nothing_to_send' }

  const others = reached.length + moved.length - 1
  const body =
    (lead.target_hit ? reachedCopy(lead) : moveCopy(lead)) + moreCopy(others)
  return {
    send: {
      userId: candidate.user_id,
      ref: `price:${clock.date}:${clock.hour}:${lead.team_id}`,
      body,
      data: {
        kind: 'price_alert',
        path: `/team/${lead.team_id}`,
        teamId: lead.team_id,
      },
      localDay: clock.date,
      localHour: clock.hour,
      timezone,
      reachedTeamIds: reached.map((t) => t.team_id),
      movedTeamIds: moved.map((t) => t.team_id),
    },
  }
}

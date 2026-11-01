/**
 * ODDS API CREDITS
 *
 * Each Odds API key has 500 credits a month. ODDS_API_KEY serves UTC days
 * 1–15 and ODDS_API_KEY_2 days 16–end (see getOddsApiKeys). A key that runs
 * dry fails over to the other one, and when both are dry pricing stops, so the
 * daily summary checks both before that happens.
 *
 * The /v4/sports endpoint costs no credits and still returns the quota
 * headers, so the check itself is free.
 */

import { getActiveSportConfigs } from '@/lib/config/sports'

/** update-prices runs 6 times a day at 1 credit per sport. */
const PRICE_RUNS_PER_DAY = 6
/**
 * sync-games runs twice a day (06:05 and 22:05 UTC, so evening finals land the
 * same night); scores with daysFrom cost 2 credits per sport per run.
 */
const SCORE_CREDITS_PER_DAY = 4

export interface OddsKeyQuota {
  name: 'ODDS_API_KEY' | 'ODDS_API_KEY_2'
  /** Serves today's UTC date. */
  active: boolean
  remaining: number | null
  used: number | null
  /** Why the quota couldn't be read (never includes the key). */
  error?: string
}

export interface OddsQuotaIssue {
  key: OddsKeyQuota['name']
  detail: string
}

export function dailyOddsCredits(activeSports: number) {
  return activeSports * (PRICE_RUNS_PER_DAY + SCORE_CREDITS_PER_DAY)
}

/** UTC days, including today, that the key serving `now` has left. */
function daysLeftOnActiveKey(now: Date) {
  const day = now.getUTCDate()
  if (day <= 15) return 16 - day
  const lastDay = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)
  ).getUTCDate()
  return lastDay - day + 1
}

/**
 * Raises a key that was rejected, the serving key when it can't last until
 * the switch, and the other key when it couldn't cover a single day if the
 * serving key fails over to it.
 */
export function findOddsQuotaIssues(
  quotas: OddsKeyQuota[],
  activeSports: number,
  now: Date
): OddsQuotaIssue[] {
  const perDay = dailyOddsCredits(activeSports)
  if (perDay === 0) return []
  const issues: OddsQuotaIssue[] = []
  for (const quota of quotas) {
    if (quota.remaining === null) {
      issues.push({
        key: quota.name,
        detail: `Couldn't read its credits: ${quota.error ?? 'no quota headers'}.`,
      })
      continue
    }
    const need = quota.active ? daysLeftOnActiveKey(now) * perDay : perDay
    if (quota.remaining >= need) continue
    issues.push({
      key: quota.name,
      detail: quota.active
        ? `${quota.remaining} credits left; about ${need} needed before the other key takes over (${perDay} a day for ${activeSports} sports).`
        : `${quota.remaining} credits left, under one day of use (${perDay}) if it has to cover for the serving key.`,
    })
  }
  return issues
}

function header(response: Response, name: string) {
  const value = response.headers.get(name)
  if (value === null) return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

export async function getOddsApiQuota(now = new Date()): Promise<{
  quotas: OddsKeyQuota[]
  issues: OddsQuotaIssue[]
}> {
  const firstServes = now.getUTCDate() <= 15
  const keys = [
    { name: 'ODDS_API_KEY' as const, active: firstServes },
    { name: 'ODDS_API_KEY_2' as const, active: !firstServes },
  ]
  const quotas: OddsKeyQuota[] = []
  for (const { name, active } of keys) {
    const key = process.env[name]
    if (!key) continue
    try {
      const response = await fetch(
        `https://api.the-odds-api.com/v4/sports/?apiKey=${encodeURIComponent(key)}`,
        { signal: AbortSignal.timeout(10000), cache: 'no-store' }
      )
      const remaining = header(response, 'x-requests-remaining')
      quotas.push({
        name,
        active,
        remaining: response.ok ? remaining : null,
        used: header(response, 'x-requests-used'),
        error: response.ok ? undefined : `HTTP ${response.status}`,
      })
    } catch {
      quotas.push({
        name,
        active,
        remaining: null,
        used: null,
        error: 'request failed',
      })
    }
  }
  return {
    quotas,
    issues: findOddsQuotaIssues(quotas, getActiveSportConfigs().length, now),
  }
}

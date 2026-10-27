/**
 * The complete analytics event catalogue (docs/analytics.md lists it too).
 *
 * Every parameter is a bounded category or a small number. Never add player
 * IDs, usernames, emails, invite codes, balances, free text or URLs here.
 */
export type AuthMethod = 'email' | 'apple' | 'google'

export type AnalyticsEvent =
  | { name: 'first_team_started' | 'trade_preview' }
  | { name: 'auth_started'; method: AuthMethod; flow: 'create' | 'sign_in' }
  | {
      name: 'auth_result'
      method: AuthMethod
      outcome: 'success' | 'cancelled' | 'error' | 'confirmation_required'
    }
  | { name: 'onboarding_save'; outcome: 'started' | 'error' }
  | { name: 'trade_attempt'; side: 'buy' | 'sell' }
  | { name: 'trade_failed'; outcome: 'rejected' | 'unknown' }
  | { name: 'login'; method: AuthMethod }
  /** Account finished onboarding: the moment a new player exists. */
  | { name: 'sign_up'; method: AuthMethod }
  | { name: 'onboarding_complete'; withTeam: boolean }
  /** Server confirmed this account's first completed buy or sell. */
  | { name: 'first_trade'; side: 'buy' | 'sell'; sport: string }
  | {
      name: 'my_team_set'
      ticker: string
      sport: string
      source: 'onboarding' | 'profile'
    }
  | {
      name: 'trade_buy' | 'trade_sell'
      ticker: string
      /** Sport name ("Hockey"), never a league code. */
      sport: string
      quantity: number
      /** Raw Sporty Coin total; only its bucket is sent. */
      amount: number
    }
  | {
      name: 'daily_share_revealed'
      sport: string
      source: 'daily' | 'challenge' | 'badge' | 'referral' | 'quest' | 'guest'
    }
  | { name: 'invite_shared'; method: 'share_sheet' | 'email' }
  | {
      name: 'invite_redeemed'
      source: 'link' | 'code'
      /** completed = bonus paid now; pending = paid after the first trade. */
      status: 'completed' | 'pending'
    }
  | { name: 'share_card_shared'; card: ShareCardKind }
  | { name: 'challenge_complete' | 'badge_earned'; title: string }
  /** Daily Draft: first pick of the day's draft made. */
  | { name: 'draft_started'; signedIn: boolean }
  /** Fifth pick saved; `longshots` is how many long shots were picked (0-5). */
  | { name: 'draft_submitted'; signedIn: boolean; longshots: number }
  | { name: 'draft_shared'; status: 'live' | 'final' }

export type ShareCardKind = 'sale' | 'rank' | 'position' | 'draft'

type Params = Record<string, string | number>

/** Coarse Sporty Coin bands so a trade's exact size is never reported. */
export function amountBucket(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return '0'
  if (amount < 10) return '<10'
  if (amount < 50) return '10-49'
  if (amount < 100) return '50-99'
  if (amount < 500) return '100-499'
  if (amount < 1000) return '500-999'
  return '1000+'
}

/** GA4 caps parameter values at 100 characters. */
const short = (value: string) => value.slice(0, 100)

/** Parameters sent for an event (login is sent through logLogin). */
export function eventParams(event: AnalyticsEvent): Params {
  switch (event.name) {
    case 'first_team_started':
    case 'trade_preview':
      return {}
    case 'auth_started':
      return { method: event.method, flow: event.flow }
    case 'auth_result':
      return { method: event.method, outcome: event.outcome }
    case 'onboarding_save':
    case 'trade_failed':
      return { outcome: event.outcome }
    case 'trade_attempt':
      return { side: event.side }

    case 'login':
    case 'sign_up':
      return { method: event.method }
    case 'onboarding_complete':
      return { with_team: event.withTeam ? 'yes' : 'no' }
    case 'first_trade':
      return { side: event.side, sport: short(event.sport) }
    case 'daily_share_revealed':
      return { sport: short(event.sport), source: event.source }
    case 'my_team_set':
      return {
        ticker: short(event.ticker),
        sport: short(event.sport),
        source: event.source,
      }
    case 'trade_buy':
    case 'trade_sell':
      return {
        ticker: short(event.ticker),
        sport: short(event.sport),
        quantity: Math.max(0, Math.round(event.quantity)),
        amount_bucket: amountBucket(event.amount),
      }
    case 'invite_shared':
      return { method: event.method }
    case 'invite_redeemed':
      return { source: event.source, status: event.status }
    case 'share_card_shared':
      return { card: event.card }
    case 'challenge_complete':
    case 'badge_earned':
      return { title: short(event.title) }
    case 'draft_started':
      return { signed_in: event.signedIn ? 'yes' : 'no' }
    case 'draft_submitted':
      return {
        signed_in: event.signedIn ? 'yes' : 'no',
        longshots: Math.max(0, Math.min(5, Math.round(event.longshots))),
      }
    case 'draft_shared':
      return { status: event.status }
  }
}

/** Supabase `app_metadata.provider` → a fixed method label. */
export function authMethod(provider: unknown): AuthMethod {
  return provider === 'apple' || provider === 'google' ? provider : 'email'
}

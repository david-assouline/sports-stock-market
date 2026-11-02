/**
 * The complete analytics event catalogue (docs/analytics.md lists it too).
 *
 * Every parameter is a bounded category or a small number. Never add player
 * IDs, usernames, emails, invite codes, balances, free text or URLs here.
 */
export type AuthMethod = 'email' | 'apple' | 'google'

export type AnalyticsEvent =
  | { name: 'first_team_started' | 'trade_preview' }
  /** Watchlist: a team starred or unstarred, an alert price saved. */
  | { name: 'team_watched' | 'team_unwatched' | 'price_alert_set' }
  /** The weekly recap screen was opened. */
  | { name: 'recap_viewed' | 'wrapped_viewed' }
  /** Private groups: one created, its invite shared, or one joined. */
  | { name: 'group_created' | 'group_shared' }
  | { name: 'group_joined'; source: 'link' | 'code' }
  | { name: 'auth_started'; method: AuthMethod; flow: 'create' | 'sign_in' }
  | {
      name: 'auth_result'
      method: AuthMethod
      outcome:
        | 'success'
        | 'cancelled'
        | 'error'
        | 'confirmation_required'
        /** The emailed confirmation link was opened and signed the player in. */
        | 'confirmed'
    }
  | { name: 'onboarding_save'; outcome: 'started' | 'error' }
  | { name: 'trade_attempt'; side: 'buy' | 'sell' }
  | { name: 'quick_trade_opened'; side: 'buy' | 'sell' }
  | { name: 'push_setting_changed'; setting: string; on: boolean }
  | { name: 'season_reminder_set'; sport: string }
  | { name: 'duel_challenged' }
  | { name: 'shop_purchase'; item: string }
  | { name: 'cosmetic_worn'; kind: string; on: boolean }
  | { name: 'duel_answered'; accepted: boolean }
  | { name: 'trade_failed'; outcome: 'rejected' | 'unknown' }
  | { name: 'login'; method: AuthMethod }
  /** Account finished onboarding: the moment a new player exists. */
  | { name: 'sign_up'; method: AuthMethod }
  | { name: 'onboarding_complete'; withTeam: boolean }
  /** Server confirmed this account's first completed buy or sell. */
  | {
      name: 'first_trade'
      side: 'buy' | 'sell'
      sport: string
      /** The auth account's created_at; only its age band is sent. */
      accountCreatedAt?: string
      /** Whether this install was used as a guest before the account existed. */
      origin: AccountOrigin
    }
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
  /** A guest hit an account-only action and was sent to sign-in. */
  | { name: 'signup_prompted'; trigger: SignupTrigger }
  /** A guest tapped a team in the first-team picker. */
  | { name: 'first_team_picked'; sport: string }
  /** A gift drawn as a guest moved into the new account. */
  | { name: 'guest_gift_claimed' }
  /** Result of a notification permission request. */
  | {
      name: 'push_permission'
      prompt: 'provisional' | 'full'
      outcome: 'granted' | 'provisional' | 'denied'
    }

/** What sent a guest to sign-in. */
export type SignupTrigger = 'trade' | 'holders' | 'gate' | 'gift'

export type ShareCardKind =
  'sale' | 'rank' | 'position' | 'draft' | 'recap' | 'wrapped'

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

/**
 * The ISO week an account was created ("2026-W44"), as a GA4 user property so
 * reports can split by sign-up cohort. Coarse on purpose: analytics carries no
 * user ID. Null without a valid date.
 */
export function signupWeek(createdAt: string | undefined): string | null {
  const created = createdAt ? new Date(createdAt) : null
  if (!created || !Number.isFinite(created.getTime())) return null
  // ISO 8601: weeks start Monday; week 1 holds the year's first Thursday.
  const day = new Date(
    Date.UTC(
      created.getUTCFullYear(),
      created.getUTCMonth(),
      created.getUTCDate()
    )
  )
  const weekday = day.getUTCDay() || 7
  day.setUTCDate(day.getUTCDate() + 4 - weekday)
  const yearStart = Date.UTC(day.getUTCFullYear(), 0, 1)
  const week = Math.ceil(((day.getTime() - yearStart) / 86_400_000 + 1) / 7)
  return `${day.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

export type AccountOrigin = 'guest' | 'direct' | 'unknown'

/** `guest` when the install was used signed out before the account existed. */
export function accountOrigin(
  guestSeenAt: string | null,
  accountCreatedAt: string | undefined
): AccountOrigin {
  const created = accountCreatedAt ? Date.parse(accountCreatedAt) : NaN
  if (!Number.isFinite(created)) return 'unknown'
  const seen = guestSeenAt ? Date.parse(guestSeenAt) : NaN
  return Number.isFinite(seen) && seen <= created ? 'guest' : 'direct'
}

/** How long after sign-up something happened, in coarse bands. */
export function signupAgeBucket(createdAt: string | undefined, now: number) {
  const ms = createdAt ? now - Date.parse(createdAt) : NaN
  if (!Number.isFinite(ms) || ms < 0) return 'unknown'
  const minutes = ms / 60_000
  if (minutes < 5) return '<5m'
  if (minutes < 60) return '<1h'
  if (minutes < 1440) return '<1d'
  if (minutes < 10_080) return '<7d'
  return '7d+'
}

/** GA4 caps parameter values at 100 characters. */
const short = (value: string) => value.slice(0, 100)

/** Parameters sent for an event (login is sent through logLogin). */
export function eventParams(event: AnalyticsEvent): Params {
  switch (event.name) {
    case 'first_team_started':
    case 'trade_preview':
    case 'team_watched':
    case 'team_unwatched':
    case 'price_alert_set':
    case 'recap_viewed':
    case 'wrapped_viewed':
    case 'group_created':
    case 'group_shared':
      return {}
    case 'auth_started':
      return { method: event.method, flow: event.flow }
    case 'auth_result':
      return { method: event.method, outcome: event.outcome }
    case 'onboarding_save':
    case 'trade_failed':
      return { outcome: event.outcome }
    case 'trade_attempt':
    case 'quick_trade_opened':
      return { side: event.side }
    case 'duel_challenged':
      return {}
    case 'shop_purchase':
      return { item: short(event.item) }
    case 'cosmetic_worn':
      return { kind: event.kind, on: event.on ? 'yes' : 'no' }
    case 'duel_answered':
      return { accepted: event.accepted ? 'yes' : 'no' }
    case 'season_reminder_set':
      return { sport: short(event.sport) }
    case 'push_setting_changed':
      return { setting: event.setting, on: event.on ? 'yes' : 'no' }

    case 'login':
    case 'sign_up':
      return { method: event.method }
    case 'onboarding_complete':
      return { with_team: event.withTeam ? 'yes' : 'no' }
    case 'first_trade':
      return {
        side: event.side,
        sport: short(event.sport),
        since_signup: signupAgeBucket(event.accountCreatedAt, Date.now()),
        from: event.origin,
      }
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
    case 'signup_prompted':
      return { trigger: event.trigger }
    case 'first_team_picked':
      return { sport: short(event.sport) }
    case 'guest_gift_claimed':
      return {}
    case 'push_permission':
      return { prompt: event.prompt, outcome: event.outcome }
    case 'group_joined':
      return { source: event.source }
  }
}

/** Supabase `app_metadata.provider` → a fixed method label. */
export function authMethod(provider: unknown): AuthMethod {
  return provider === 'apple' || provider === 'google' ? provider : 'email'
}

/** A gifted share on an invite link: types and copy. Pure, unit-tested. */

export interface InviteShareTeam {
  teamId: string
  ticker: string
  /** Short team name, e.g. "Dodgers". */
  name: string
  teamName: string
  league: string
  color: string
  secondary: string | null
  price: number
}

export interface HeldInviteShare extends InviteShareTeam {
  id: string
  expiresAt: string
}

export interface AddableInviteShare extends InviteShareTeam {
  available: number
}

export interface InviteShareState {
  held: HeldInviteShare | null
  /** Gifted shares that could be added. Empty while one is held. */
  shares: AddableInviteShare[]
}

/** How long a held share waits for a new player before it comes back. */
export const INVITE_SHARE_DAYS = 14

const DAY_MS = 24 * 60 * 60 * 1000

function article(name: string) {
  return /^[aeiou]/i.test(name) ? 'an' : 'a'
}

/** "Add a Dodgers share to your invite". */
export function addInviteShareLabel(name: string) {
  return `Add ${article(name)} ${name} share to your invite`
}

/** "Your invite includes 1 Dodgers share". */
export function inviteShareLine(name: string) {
  return `Your invite includes 1 ${name} share`
}

/** Whole days until the share comes back, never below zero. */
export function inviteShareDaysLeft(expiresAt: string, now: number) {
  const ms = Date.parse(expiresAt) - now
  return Number.isFinite(ms) ? Math.max(0, Math.ceil(ms / DAY_MS)) : 0
}

/** "Back to you in 9 days if no one joins". */
export function inviteShareReturnLine(expiresAt: string, now: number) {
  const days = inviteShareDaysLeft(expiresAt, now)
  if (days <= 1) return 'Back to you within a day if no one joins'
  return `Back to you in ${days} days if no one joins`
}

/** The share-sheet text, with the held share when there is one. */
export function inviteText(
  url: string,
  giftShares: number,
  shareName?: string | null
) {
  const base = `Trade your favorite teams with me on Sporty Stocks. You get ${giftShares} free shares of a random team when you join`
  return shareName
    ? `${base}. ${inviteShareLine(shareName)}: ${url}`
    : `${base}: ${url}`
}

/** Shown after a code is applied on the Invite screen. */
export function redeemNotice(
  referrer: string,
  giftShares: number,
  shareTeamName?: string | null
) {
  return shareTeamName
    ? `You joined ${referrer}’s invite. Your ${giftShares}-share gift and 1 ${shareTeamName} share are in your gift box on Home.`
    : `You joined ${referrer}’s invite. Your ${giftShares}-share gift is in your gift box on Home.`
}

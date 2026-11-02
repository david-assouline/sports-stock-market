/** The switches in Profile → Notifications and the push kinds each covers. */
export const PUSH_GROUPS = [
  {
    key: 'games',
    label: 'Game results',
    detail: 'When a game moves a team you own 5% or more',
    kinds: ['game_result'],
  },
  {
    key: 'alerts',
    label: 'Price alerts',
    detail: 'Teams you watch',
    kinds: ['price_alert'],
  },
  {
    key: 'recap',
    label: 'Weekly recap',
    detail: 'Monday, when your week moved',
    kinds: ['recap'],
  },
  {
    key: 'gifts',
    label: 'Gifts and streaks',
    detail: 'A gift waiting, a streak about to end',
    kinds: ['gift', 'streak'],
  },
  {
    key: 'friends',
    label: 'Leaderboard and friends',
    detail: 'Passed this week, head-to-head challenges',
    kinds: ['leaderboard', 'duel'],
  },
  {
    key: 'seasons',
    label: 'Seasons',
    detail: 'Championship payouts and Opening Day',
    kinds: ['payout', 'season_open'],
  },
] as const

export type PushGroup = (typeof PUSH_GROUPS)[number]

/** A group is on unless every one of its kinds is muted. */
export function groupOn(muted: readonly string[], group: PushGroup) {
  return !group.kinds.every((k) => muted.includes(k))
}

/** The muted list after switching a group on or off, sorted and unique. */
export function withGroup(
  muted: readonly string[],
  group: PushGroup,
  on: boolean
): string[] {
  const kinds: readonly string[] = group.kinds
  const next = on
    ? muted.filter((k) => !kinds.includes(k))
    : [...muted, ...kinds]
  return [...new Set(next)].sort()
}

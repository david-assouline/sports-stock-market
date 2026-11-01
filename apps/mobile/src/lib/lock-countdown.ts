/** Show the countdown only once the lock is this close. */
export const LOCK_COUNTDOWN_MS = 6 * 60 * 60 * 1000

/** "42m", "2h 10m", "1h": minutes rounded up so it never reads 0m early. */
export function untilLabel(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000))
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest}m`
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`
}

/**
 * "Locks in 42m" before a game, "Locked" while trading is paused, otherwise
 * null. `locksAt` comes from get_market: kickoff minus the 2h lock lead.
 */
export function lockLabel(
  locksAt: number | null,
  isLocked: boolean,
  now: number
): string | null {
  if (isLocked) return 'Locked'
  if (locksAt === null) return null
  const left = locksAt - now
  if (left <= 0 || left > LOCK_COUNTDOWN_MS) return null
  return `Locks in ${untilLabel(left)}`
}

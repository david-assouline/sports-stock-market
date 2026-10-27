/** Daily quests, the featured matchup and friend copy. Pure, unit-tested. */

export type QuestKey = 'gift' | 'team-today' | 'trade' | 'movers' | 'friend'

export interface QuestItem {
  key: string
  name: string
  done: boolean
}

export interface GameQuests {
  day: string
  items: QuestItem[]
  completed: boolean
  /** When the bonus gift arrives: kickoff of today's featured game. */
  unlocks_at: string | null
  /** Server-measured seconds until unlocks_at (0 once it's passed). */
  unlock_seconds: number
  rewarded: boolean
  month_sets: number
  month_target: number
}

export interface Featured {
  home: string
  away: string
  weight: number
}

/** True when a quest is in today's set and not done yet. */
export function needsQuest(
  quests: GameQuests | null | undefined,
  key: QuestKey
): boolean {
  return !!quests?.items.some((q) => q.key === key && !q.done)
}

/** The short status beside "Today": what finishing the set gets you. */
export function questStatus(
  quests: GameQuests,
  formatTime: (iso: string) => string
): string {
  if (quests.rewarded) return 'Done for today'
  if (quests.completed)
    return quests.unlock_seconds > 0 && quests.unlocks_at
      ? `Gift at kickoff, ${formatTime(quests.unlocks_at)}`
      : 'Gift on its way'
  return `Finish ${quests.items.length} for a gift`
}

/** "Featured: Brewers vs Rays · 3× in today's draw". */
export function featuredLine(featured: Featured | null | undefined) {
  if (!featured || !(featured.weight > 1)) return null
  return `Featured: ${featured.away} vs ${featured.home} · ${featured.weight}× in today’s draw`
}

/**
 * Index for a random number r in [0, 1) where each item's chance is its
 * weight's share of the total. Mirrors the server's weighted draw.
 */
export function weightedIndex(weights: number[], r: number): number {
  const total = weights.reduce((sum, w) => sum + Math.max(0, w), 0)
  if (total <= 0)
    return Math.min(weights.length - 1, Math.floor(r * weights.length))
  let target = r * total
  for (let i = 0; i < weights.length; i++) {
    target -= Math.max(0, weights[i] ?? 0)
    if (target < 0) return i
  }
  return weights.length - 1
}

/** A friend streak on a profile row. */
export function friendStreakLabel(days: number): string {
  return days <= 0 ? 'Open today to start' : `${days}-day streak`
}

/** Share counts on the send sheet. */
export function sendableLabel(available: number): string {
  return available === 1 ? '1 gifted share' : `${available} gifted shares`
}

/**
 * Gift rarity, set by a team's share price when it was drawn. Cheaper teams
 * read plain; pricier teams land more premium in the opening reel. Tiers are
 * shown as words, each in its tier color (no green: gains only; no red:
 * losses). Thresholds split today's eligible teams
 * roughly 40/30/20/5/5.
 */
export type RarityKey = 'common' | 'rare' | 'epic' | 'elite' | 'legendary'

export interface Rarity {
  key: RarityKey
  label: string
  /** Lowest share price in Sporty Coins for this tier. */
  min: number
  /** Label color, readable on light and dark surfaces. */
  color: string
  /** 0 (plain) to 4 (most premium): drives glow, burst and haptics. */
  level: 0 | 1 | 2 | 3 | 4
}

/** Highest tier first. */
export const RARITIES: readonly Rarity[] = [
  { key: 'legendary', color: '#D4A20A', label: 'Legendary', min: 20, level: 4 },
  { key: 'elite', color: '#E0479E', label: 'Elite', min: 10, level: 3 },
  { key: 'epic', color: '#8B5CF6', label: 'Epic', min: 5, level: 2 },
  { key: 'rare', color: '#3B82F6', label: 'Rare', min: 2, level: 1 },
  { key: 'common', color: '#8D93A3', label: 'Common', min: 0, level: 0 },
]

export function rarityFor(price: number): Rarity {
  return RARITIES.find((r) => price >= r.min) ?? RARITIES[RARITIES.length - 1]!
}

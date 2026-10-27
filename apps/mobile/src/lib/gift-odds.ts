import { RARITIES, rarityFor, type Rarity, type RarityKey } from '@sporty/brand'

/** Teams of each tier in a gift's draw, from the share snapshot. */
export type TierCounts = Partial<Record<RarityKey, number>>

export interface TierOdds {
  rarity: Rarity
  /** Whole percent, or '<1' for a tier that is in the draw but rare. */
  percent: string
}

/**
 * Each team in the draw has the same chance, so a tier's odds are its share
 * of the pool. Tiers with no team are left out; highest tier first.
 */
export function tierOdds(
  tiers: TierCounts | null | undefined,
  pool?: number
): TierOdds[] {
  if (!tiers) return []
  const counts = RARITIES.map((r) => ({
    rarity: r,
    count: Math.max(0, Math.floor(Number(tiers[r.key] ?? 0))),
  }))
  const total =
    pool && pool > 0 ? pool : counts.reduce((sum, t) => sum + t.count, 0)
  if (total <= 0) return []
  return counts
    .filter((t) => t.count > 0)
    .map(({ rarity, count }) => {
      const pct = (count / total) * 100
      return { rarity, percent: pct < 0.5 ? '<1' : String(Math.round(pct)) }
    })
}

interface DrawSnapshot {
  tiers?: TierCounts
  pool?: number
  /** Featured draws: each tier's total weight (a featured team counts 3). */
  tierWeights?: TierCounts
  poolWeight?: number
}

/** The odds a gift was drawn with, featured weights included. */
export function drawOdds(share: DrawSnapshot): TierOdds[] {
  return share.tierWeights && share.poolWeight
    ? tierOdds(share.tierWeights, share.poolWeight)
    : tierOdds(share.tiers, share.pool)
}

/** The bad-luck meter: how many gifts until Epic or better is guaranteed. */
export function luckLabel(luck: number | null | undefined): string | null {
  if (!luck || !Number.isFinite(luck) || luck < 1) return null
  return luck === 1 ? 'Epic+ guaranteed' : `Epic+ in ${Math.floor(luck)}`
}

interface GiftLike {
  id: string
  share?: { price?: number; value: number; quantity: number } | null
}

function priceOf(g: GiftLike) {
  const s = g.share
  if (!s) return 0
  return s.price ?? s.value / Math.max(1, s.quantity || 1)
}

/** "Open all" reveals cheaper gifts first so the rarest lands last. */
export function revealOrder<T extends GiftLike>(gifts: T[]): T[] {
  return gifts
    .map((g, i) => ({ g, i, p: priceOf(g) }))
    .sort((a, b) => a.p - b.p || a.i - b.i)
    .map((x) => x.g)
}

/** One summary line: "+7 shares, 1 Legendary" (the best tier pulled). */
export function openAllSummary(gifts: GiftLike[]): string {
  const shares = gifts.reduce(
    (sum, g) => sum + Math.max(1, Math.floor(g.share?.quantity || 1)),
    0
  )
  const best = gifts.reduce<Rarity | null>((top, g) => {
    const r = rarityFor(priceOf(g))
    return !top || r.level > top.level ? r : top
  }, null)
  const head = `+${shares} ${shares === 1 ? 'share' : 'shares'}`
  if (!best || best.level === 0) return head
  const count = gifts.filter(
    (g) => rarityFor(priceOf(g)).key === best.key
  ).length
  return `${head}, ${count} ${best.label}`
}

/** Trade-ups: the next tier and the odds of each team in it. */
export function tradeUpOdds(pool: number): string {
  if (pool <= 0) return 'No team in the draw right now'
  if (pool === 1) return '1 team, 100%'
  const pct = 100 / pool
  return `1 of ${pool} teams, ${pct < 1 ? '<1' : Math.round(pct)}% each`
}

export class TradeFailure extends Error {
  readonly uncertain: boolean
  constructor(message: string, uncertain: boolean) {
    super(message)
    this.uncertain = uncertain
  }
}

/** Locks immediately, before React can render a disabled button. */
export class TradeSubmission {
  private locked = false

  begin() {
    if (this.locked) return false
    this.locked = true
    return true
  }

  reject(error: unknown) {
    // Only an explicit server rejection proves that no trade took place.
    if (error instanceof TradeFailure && !error.uncertain) this.locked = false
  }
}

/** Coin amounts offered when buying by coins (plus Max). */
export const SPEND_CHOICES = [100, 250, 500] as const

/**
 * Whole shares a coin amount buys, capped at what the player can afford.
 * Zero when the amount is less than one share.
 */
export function sharesForCoins(coins: number, price: number, maxQty: number) {
  if (!(price > 0) || !(coins > 0)) return 0
  // A hair of tolerance so ◆100 buys 4 shares at ◆25.00 despite float noise.
  return Math.max(0, Math.min(maxQty, Math.floor(coins / price + 1e-9)))
}

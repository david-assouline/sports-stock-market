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

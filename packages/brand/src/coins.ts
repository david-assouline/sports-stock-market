// Sporty Coins (SC): the only currency in the product. Never render "$".

export const CURRENCY_NAME = 'Sporty Coins'
export const CURRENCY_CODE = 'SC'
export const STARTING_BALANCE = 1_000
export const CHAMPION_PAYOUT_PER_SHARE = 100

/**
 * Teams priced under this can only be sold, not bought (long shots near
 * elimination). Enforced by execute_buy in the database; keep in step.
 */
export const MIN_BUY_PRICE = 0.5

export const canBuyAt = (price: number) => price >= MIN_BUY_PRICE

interface FormatCoinsOptions {
  /** Decimal places. Defaults to 2 when the value has cents, else 0. */
  decimals?: number
  /** Prefix + or − for signed changes. */
  signed?: boolean
  /** Abbreviate large values (12.4K, 1.2M) for chart axes. */
  compact?: boolean
}

/** Number only, no glyph. Pair with the coin glyph in UI. */
export function formatCoins(
  value: number,
  opts: FormatCoinsOptions = {}
): string {
  const abs = Math.abs(value)
  const decimals = opts.decimals ?? (Number.isInteger(abs) ? 0 : 2)
  const body = opts.compact
    ? new Intl.NumberFormat('en-US', {
        notation: 'compact',
        maximumFractionDigits: 1,
      }).format(abs)
    : new Intl.NumberFormat('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }).format(abs)
  const sign = value < 0 ? '−' : opts.signed && value > 0 ? '+' : ''
  return `${sign}${body}`
}

/** Plain-text form for places that can't render the glyph (axes, push, email). */
export function formatCoinsText(
  value: number,
  opts: FormatCoinsOptions = {}
): string {
  return `${formatCoins(value, opts)} ${CURRENCY_CODE}`
}

/** Spoken form for screen readers. */
export function coinsLabel(value: number): string {
  const n = formatCoins(value)
  return `${value < 0 ? 'minus ' : ''}${n.replace('−', '')} ${CURRENCY_NAME}`
}

/**
 * Championship odds (0–1) as a whole percent people read at a glance:
 * "12%", "<1%" for long shots, ">99%" for near-locks.
 */
export function formatOdds(probability: number): string {
  if (!Number.isFinite(probability) || probability <= 0) return '0%'
  const pct = probability * 100
  if (pct < 1) return '<1%'
  if (pct > 99) return '>99%'
  return `${Math.round(pct)}%`
}

export function formatPercent(
  value: number,
  opts: { signed?: boolean } = {}
): string {
  // Round first so tiny moves don't print as "−0.00%".
  const rounded = Math.round(value * 100) / 100
  const sign =
    rounded < 0 ? '−' : opts.signed !== false && rounded > 0 ? '+' : ''
  return `${sign}${Math.abs(rounded).toFixed(2)}%`
}

import { coinsLabel, formatCoins } from '@sporty/brand'

import { cn } from '@/lib/utils'

/**
 * The Sporty Coins glyph: the logo mark in one flat color (CSS mask, so it
 * takes `color`). Green (`text-coin`) on light, white on dark or team color.
 */
export function Coin({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-block h-[0.8em] w-[0.7em] shrink-0 bg-current align-[-0.08em] text-coin',
        className
      )}
      style={{
        maskImage: 'url(/assets/coin.svg)',
        WebkitMaskImage: 'url(/assets/coin.svg)',
        maskSize: 'contain',
        WebkitMaskSize: 'contain',
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        maskPosition: 'center',
        WebkitMaskPosition: 'center',
      }}
    />
  )
}

interface CoinsProps {
  value: number
  decimals?: number
  signed?: boolean
  className?: string
  /** Glyph color override, e.g. "text-white" on team-colored surfaces. */
  coinClassName?: string
}

/** An amount of Sporty Coins: glyph + number. Never "$". */
export function Coins({
  value,
  decimals,
  signed,
  className,
  coinClassName,
}: CoinsProps) {
  const text = formatCoins(value, { decimals, signed })
  const sign = text.startsWith('+') || text.startsWith('−') ? text[0] : ''
  return (
    <span
      className={cn(
        'inline-flex items-baseline gap-[0.08em] whitespace-nowrap tabular-nums',
        className
      )}
    >
      <span className="sr-only">{coinsLabel(value)}</span>
      <span
        aria-hidden="true"
        className="inline-flex items-baseline gap-[0.08em]"
      >
        {sign}
        <Coin className={coinClassName} />
        {sign ? text.slice(1) : text}
      </span>
    </span>
  )
}

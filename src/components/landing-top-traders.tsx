import { formatPercent, STARTING_BALANCE } from '@sporty/brand'

import { Coins } from '@/components/coin'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

interface Trader {
  rank: number
  username: string
  gainPercent: number
  avatar: string
}

// Everyone starts with the same 1,000 SC, so balance follows from the gain.
const mockTraders: Trader[] = [
  { rank: 1, username: 'mike_d', gainPercent: 72.3, avatar: 'MD' },
  { rank: 2, username: 'jess92', gainPercent: 58.9, avatar: 'J9' },
  { rank: 3, username: 'carlos_trades', gainPercent: 45.2, avatar: 'CT' },
  { rank: 4, username: 'alex_k', gainPercent: 31.8, avatar: 'AK' },
  { rank: 5, username: 'sam_w', gainPercent: 24.6, avatar: 'SW' },
]

export function LandingTopTraders() {
  return (
    <div className="flex h-full w-full min-w-0 flex-col rounded-xl bg-surface text-left">
      <div className="px-6 pt-6 pb-2">
        <h2 className="text-lg font-bold tracking-[-0.02em]">Top traders</h2>
        <p className="font-mono text-xs uppercase tracking-[0.12em] text-text-3">
          Sample leaderboard
        </p>
      </div>
      <ol className="divide-y divide-border px-6 pb-2">
        {mockTraders.map((trader) => (
          <li
            key={trader.rank}
            className="flex min-w-0 items-center gap-3 py-3"
          >
            {/* Rank: #1 earns the trophy (game layer); the rest stay neutral. */}
            <span
              className={cn(
                'flex size-10 shrink-0 items-center justify-center rounded-md text-sm font-extrabold',
                trader.rank === 1
                  ? 'bg-trophy text-[#0C0E14]'
                  : 'bg-background text-foreground'
              )}
            >
              <span className="sr-only">Rank </span>
              {trader.rank}
            </span>

            <span
              aria-hidden="true"
              className="hidden size-10 shrink-0 items-center justify-center rounded-full bg-background text-xs font-semibold text-text-2 sm:flex"
            >
              {trader.avatar}
            </span>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold sm:text-base">
                {trader.username}
              </p>
              <Coins
                value={Math.round(
                  STARTING_BALANCE * (1 + trader.gainPercent / 100)
                )}
                decimals={0}
                className="text-xs text-text-3 sm:text-sm"
              />
            </div>

            <Badge variant={trader.gainPercent >= 0 ? 'gain' : 'loss'}>
              {formatPercent(trader.gainPercent)}
            </Badge>
          </li>
        ))}
      </ol>
    </div>
  )
}

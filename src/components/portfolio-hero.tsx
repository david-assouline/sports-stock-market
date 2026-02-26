import {
  IconTrendingDown,
  IconTrendingUp,
  IconTrophy,
} from '@tabler/icons-react'
import type { PortfolioStats } from '@/app/dashboard/actions'

interface PortfolioHeroProps {
  stats: PortfolioStats
}

function StatChip({
  label,
  value,
  highlight,
}: {
  label: string
  value: string
  highlight?: boolean
}) {
  return (
    <div className="flex items-center gap-1.5 rounded-lg border bg-muted/40 px-3 py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span
        className={`tabular-nums font-medium ${highlight ? 'text-primary' : ''}`}
      >
        {value}
      </span>
    </div>
  )
}

export function PortfolioHero({ stats }: PortfolioHeroProps) {
  const isUp = stats.dailyGainLoss >= 0
  const hasDaily = stats.dailyGainLoss !== 0
  const sign = (n: number) => (n >= 0 ? '+' : '')

  const fmt = (n: number, decimals = 2) =>
    n.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })

  const allTimeIsUp = stats.totalGainLoss >= 0

  return (
    <div className="px-4 lg:px-6">
      <div className="rounded-xl border bg-gradient-to-br from-primary/5 via-transparent to-transparent p-6">
        {/* Label */}
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Portfolio Value
        </p>

        {/* Hero number + daily badge */}
        <div className="mt-2 flex flex-wrap items-baseline gap-3">
          <span className="text-5xl font-bold tabular-nums tracking-tight">
            ${fmt(stats.totalValue)}
          </span>

          {hasDaily && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-semibold tabular-nums ${
                isUp
                  ? 'bg-primary/15 text-primary'
                  : 'bg-destructive/15 text-destructive'
              }`}
            >
              {isUp ? (
                <IconTrendingUp className="size-3.5" />
              ) : (
                <IconTrendingDown className="size-3.5" />
              )}
              {sign(stats.dailyGainLoss)}${fmt(Math.abs(stats.dailyGainLoss))} (
              {sign(stats.dailyGainLossPercent)}
              {fmt(Math.abs(stats.dailyGainLossPercent))}%) today
            </span>
          )}
        </div>

        {/* Divider */}
        <div className="my-4 border-t border-border/50" />

        {/* Stat chips */}
        <div className="flex flex-wrap gap-2">
          <StatChip label="Cash" value={`$${fmt(stats.cashBalance)}`} />
          <StatChip label="Invested" value={`$${fmt(stats.holdingsValue)}`} />
          <div
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm ${
              allTimeIsUp
                ? 'border-primary/20 bg-primary/10'
                : 'border-destructive/20 bg-destructive/10'
            }`}
          >
            {allTimeIsUp ? (
              <IconTrendingUp className={`size-3.5 text-primary`} />
            ) : (
              <IconTrendingDown className={`size-3.5 text-destructive`} />
            )}
            <span className="text-muted-foreground">P/L</span>
            <span
              className={`tabular-nums font-semibold ${allTimeIsUp ? 'text-primary' : 'text-destructive'}`}
            >
              {sign(stats.totalGainLoss)}${fmt(Math.abs(stats.totalGainLoss))} (
              {sign(stats.totalGainLossPercent)}
              {fmt(Math.abs(stats.totalGainLossPercent))}%)
            </span>
          </div>
          {stats.rank !== null && (
            <div className="flex items-center gap-1.5 rounded-lg border bg-muted/40 px-3 py-1.5 text-sm">
              <IconTrophy className="size-3.5 text-muted-foreground" />
              <span className="text-muted-foreground">Rank</span>
              <span className="tabular-nums font-semibold">#{stats.rank}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

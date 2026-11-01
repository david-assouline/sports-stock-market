'use client'

import * as React from 'react'
import Link from 'next/link'
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ArrowLeft, Lock } from 'lucide-react'
import { formatCoinsText } from '@sporty/brand'
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart'
import { Coins } from '@/components/coin'
import {
  type SerializedTeamWithPricing,
  type PriceHistoryPoint,
} from '@/lib/services/market-data'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { formatOdds, returnIfChampion } from '../../sports'

interface TeamPageContentProps {
  team: SerializedTeamWithPricing
  /** 90 days of history, read on the server; ranges are slices of it. */
  history: PriceHistoryPoint[]
  sportSlug: string
  sportLabel: string
  faqs: { question: string; answer: string }[]
}

export function TeamPageContent({
  team,
  history,
  sportSlug,
  sportLabel,
  faqs,
}: TeamPageContentProps) {
  const [timeRange, setTimeRange] = React.useState<'7d' | '30d' | '90d'>('7d')
  const chartData = React.useMemo(() => {
    const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90
    const cutoff = new Date()
    cutoff.setUTCDate(cutoff.getUTCDate() - days)
    const from = cutoff.toISOString().split('T')[0] ?? ''
    return history.filter((p) => p.date >= from)
  }, [history, timeRange])

  const { priceChange, priceChangePercent } = React.useMemo(() => {
    if (chartData.length === 0 || !chartData[0]) {
      return { priceChange: 0, priceChangePercent: 0 }
    }
    const oldestPrice = chartData[0].price
    const change = team.currentPrice - oldestPrice
    const changePct = oldestPrice > 0 ? (change / oldestPrice) * 100 : 0
    return {
      priceChange: change,
      priceChangePercent: changePct,
    }
  }, [chartData, team.currentPrice])

  const chartDataWithCurrent = React.useMemo(() => {
    if (chartData.length === 0) return []
    return [
      ...chartData,
      { date: new Date().toISOString(), price: team.currentPrice },
    ]
  }, [chartData, team.currentPrice])

  const yAxisDomain = React.useMemo((): [number, number] | ['auto', 'auto'] => {
    if (chartDataWithCurrent.length === 0) return ['auto', 'auto']
    const prices = chartDataWithCurrent.map((d) => d.price)
    const min = Math.min(...prices)
    const max = Math.max(...prices)
    const pad = (max - min) * 0.05
    return [Math.max(0, min - pad), max + pad]
  }, [chartDataWithCurrent])

  // Marketing chrome stays in app colors; direction carries chart color.
  // Green is for gains only: a flat range draws in neutral text color.
  const flat = Math.round(priceChangePercent * 100) === 0
  const lineColor = flat
    ? 'var(--text-2)'
    : priceChangePercent < 0
      ? 'var(--loss)'
      : 'var(--gain)'
  const chartConfig = {
    price: { label: 'Price', color: lineColor },
  } satisfies ChartConfig

  const changeSign =
    priceChangePercent > 0 ? '+' : priceChangePercent < 0 ? '−' : ''

  // UTC, so the server's HTML and the browser's render agree.
  const lastUpdatedFormatted = new Date(team.lastUpdated).toLocaleDateString(
    'en-US',
    { month: 'short', day: 'numeric', timeZone: 'UTC' }
  )

  const priceStr = formatCoinsText(team.currentPrice, { decimals: 2 })

  const stats = [
    {
      label: 'Championship odds',
      value: formatOdds(team.championshipProbability),
    },
    {
      label: 'Return if champion',
      value: `${returnIfChampion(team.currentPrice).toFixed(0)}%`,
    },
    { label: 'Last updated', value: lastUpdatedFormatted },
  ]

  return (
    <div className="bg-background">
      {/* Team header band */}
      <header className="border-b border-border bg-background text-foreground">
        <div className="mx-auto w-full max-w-2xl px-6 pb-8 pt-4">
          <Link
            href={`/teams/${sportSlug}`}
            className="-ml-3 inline-flex h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-text-2 hover:bg-surface hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {sportLabel} teams
          </Link>
          <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-[-0.045em]">
            {team.fullName}
          </h1>
          <p className="mt-1 font-mono text-sm text-white/80">
            {team.abbreviation}
          </p>
          <div className="mt-6" aria-label={`Current price ${priceStr}`}>
            <p className="text-5xl font-extrabold tracking-[-0.045em]">
              <Coins
                value={team.currentPrice}
                decimals={2}
                coinClassName="text-white"
              />
            </p>
            <p
              className="mt-2 text-sm font-semibold text-white/90"
              aria-live="polite"
            >
              <Coins
                value={priceChange}
                decimals={2}
                signed
                coinClassName="text-white"
              />{' '}
              ({changeSign}
              {Math.abs(priceChangePercent).toFixed(2)}%){' '}
              <span className="font-normal text-text-2">
                past {timeRange.toUpperCase()}
              </span>
            </p>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-2xl space-y-10 px-6 py-8">
        {/* Chart */}
        <section aria-label="Price chart">
          {chartData.length === 0 ? (
            <div className="flex h-[280px] items-center justify-center rounded-xl bg-surface text-sm text-text-2">
              No price history yet
            </div>
          ) : (
            <ChartContainer
              config={chartConfig}
              className="aspect-auto h-[280px] w-full"
            >
              <AreaChart data={chartDataWithCurrent}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  minTickGap={32}
                  tickFormatter={(value) =>
                    new Date(value).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                    })
                  }
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  width={64}
                  tickFormatter={(value) =>
                    formatCoinsText(Number(value), {
                      decimals: Number(value) < 10 ? 1 : 0,
                    })
                  }
                  domain={yAxisDomain}
                />
                <ChartTooltip
                  cursor={false}
                  content={
                    <ChartTooltipContent
                      labelFormatter={(value) =>
                        new Date(value).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      }
                      formatter={(value) =>
                        formatCoinsText(Number(value), { decimals: 2 })
                      }
                      indicator="dot"
                    />
                  }
                />
                <Area
                  dataKey="price"
                  type="monotone"
                  fill={lineColor}
                  fillOpacity={0.08}
                  stroke={lineColor}
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ChartContainer>
          )}

          {/* Time range buttons */}
          <div
            className="mt-3 flex gap-1"
            role="group"
            aria-label="Select time range"
          >
            {(['7d', '30d', '90d'] as const).map((range) => (
              <button
                key={range}
                type="button"
                className={`inline-flex h-11 min-w-11 items-center justify-center rounded-lg px-4 font-mono text-xs font-semibold uppercase transition-colors ${
                  timeRange === range
                    ? 'bg-surface text-foreground'
                    : 'text-text-2 hover:bg-surface hover:text-foreground'
                }`}
                onClick={() => setTimeRange(range)}
                aria-pressed={timeRange === range}
              >
                {range.toUpperCase()}
              </button>
            ))}
          </div>
        </section>

        {/* Lock notice */}
        {team.isLocked && (
          <div className="rounded-xl bg-surface p-4" role="status">
            <div className="flex items-start gap-3">
              <Lock
                className="mt-0.5 size-5 shrink-0 text-text-2"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">Trading locked</p>
                <p className="mt-1 text-sm text-text-2">
                  {team.lockReason ||
                    'Trading is currently locked for this team.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Stats */}
        <dl className="grid grid-cols-3 gap-4 border-t border-border pt-8">
          {stats.map(({ label, value }) => (
            <div key={label}>
              <dt className="text-sm text-text-2">{label}</dt>
              <dd className="mt-1 text-xl font-extrabold">{value}</dd>
            </div>
          ))}
        </dl>

        {/* FAQ */}
        <section className="space-y-6 border-t border-border pt-8">
          <h2 className="text-2xl font-extrabold tracking-[-0.045em]">
            Questions
          </h2>
          {faqs.map(({ question, answer }) => (
            <div key={question}>
              <h3 className="font-semibold">{question}</h3>
              <p className="mt-1 text-sm leading-relaxed text-text-2">
                {answer}
              </p>
            </div>
          ))}
        </section>

        {/* Trading lives in the app */}
        <section className="space-y-4 border-t border-border pt-8 text-center">
          <h2 className="text-2xl font-extrabold tracking-[-0.045em]">
            Back the {team.teamName} in the app.
          </h2>
          <p className="text-sm text-text-2">Start with 1,000 Sporty Coins.</p>
          <GetAppButtons className="justify-center" />
        </section>
      </div>
    </div>
  )
}

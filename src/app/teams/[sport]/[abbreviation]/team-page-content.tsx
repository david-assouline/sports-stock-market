'use client'

import * as React from 'react'
import Link from 'next/link'
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ArrowLeft, Trophy, Lock, ChevronDown, ChevronUp } from 'lucide-react'
import { accessibleTeamColor, formatCoinsText } from '@sporty/brand'
import { Badge } from '@/components/ui/badge'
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
import { createClient } from '@/lib/supabase/client'
import { APP_STORE_URL, PLAY_STORE_URL } from '@/lib/config/app-links'
import type { Sport } from '@/lib/supabase/types'

interface SportConfig {
  name: string
  fullName: string
  championship: string
  sport: Sport
}

interface TeamPageContentProps {
  team: SerializedTeamWithPricing
  sport: string
  config: SportConfig
  sportDesc: string
  payoutMultiple: string
}

const EYEBROW = 'font-mono text-xs uppercase tracking-[0.12em] text-text-3'

function FaqItem({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = React.useState(false)
  return (
    <div className="border-b border-border last:border-0" role="listitem">
      <button
        className="flex min-h-11 w-full items-center justify-between gap-4 py-4 text-left text-sm font-semibold transition-colors hover:text-text-2"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span>{question}</span>
        {open ? (
          <ChevronUp
            className="size-4 shrink-0 text-text-3"
            aria-hidden="true"
          />
        ) : (
          <ChevronDown
            className="size-4 shrink-0 text-text-3"
            aria-hidden="true"
          />
        )}
      </button>
      {open && (
        <p className="pb-4 text-sm leading-relaxed text-text-2">{answer}</p>
      )}
    </div>
  )
}

export function TeamPageContent({
  team,
  sport,
  config,
  sportDesc,
  payoutMultiple,
}: TeamPageContentProps) {
  const [timeRange, setTimeRange] = React.useState<'7d' | '30d' | '90d'>('7d')
  const [chartData, setChartData] = React.useState<PriceHistoryPoint[]>([])
  const [isChartLoading, setIsChartLoading] = React.useState(true)

  React.useEffect(() => {
    let cancelled = false
    async function fetchChart() {
      setIsChartLoading(true)
      const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90
      const cutoff = new Date()
      cutoff.setDate(cutoff.getDate() - days)
      const supabase = createClient()
      const { data } = await supabase
        .from('team_price_history')
        .select('price, timestamp')
        .eq('team_id', team.id)
        .gte('timestamp', cutoff.toISOString())
        .order('timestamp', { ascending: true })
      if (cancelled) return
      const points: PriceHistoryPoint[] = (data ?? [])
        .map((r) => {
          const date = r.timestamp
            ? new Date(r.timestamp).toISOString().split('T')[0]
            : null
          return date ? { date, price: r.price } : null
        })
        .filter((p): p is PriceHistoryPoint => p !== null)
      setChartData(points)
      setIsChartLoading(false)
    }
    fetchChart()
    return () => {
      cancelled = true
    }
  }, [team.id, timeRange])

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

  // Teams bring the color: header band, chart line and primary CTA.
  const teamColor = accessibleTeamColor(team.color)
  // On the graphite page a line needs the brighter raw team color; the darkened
  // teamColor is only for surfaces that carry white text.
  const lineColor = team.color || teamColor
  const chartConfig = {
    price: { label: 'Price', color: lineColor },
  } satisfies ChartConfig

  const changeVariant =
    priceChange > 0 ? 'gain' : priceChange < 0 ? 'loss' : 'mono'

  const lastUpdatedFormatted = new Date(team.lastUpdated).toLocaleDateString(
    'en-US',
    { month: 'short', day: 'numeric' }
  )

  const oddsStr = `${(team.championshipProbability * 100).toFixed(1)}%`
  const priceStr = formatCoinsText(team.currentPrice, { decimals: 2 })

  const faqs = [
    {
      question: `What is the current ${team.fullName} stock price?`,
      answer: `The current ${team.fullName} stock price is ${priceStr} per share on Sporty Stocks. This price reflects their implied ${config.championship} championship probability of ${oddsStr}. Prices update in real time as odds change.`,
    },
    {
      question: `What are ${team.fullName}'s ${config.championship} odds?`,
      answer: `${team.fullName} currently have a ${oddsStr} implied probability of winning the ${config.championship}, based on real-time sports betting market data. Their stock price of ${priceStr} reflects these odds. A higher price means a stronger contender.`,
    },
    {
      question: `What happens if ${team.fullName} win the ${config.championship}?`,
      answer: `If ${team.fullName} win the ${config.championship}, each share pays 100 SC. At the current price of ${priceStr}, that is a potential return of ${payoutMultiple}. You can also sell any time before the final.`,
    },
    {
      question: `How does ${team.abbreviation} stock work?`,
      answer: `${team.abbreviation} shares are your call on ${team.fullName} winning the ${config.championship}. You buy with Sporty Coins, play money with no cash value. New players start with 1,000 SC. The price moves as odds change through the season. Each share pays 100 SC if the ${team.teamName} win it all, or sell early to lock in gains.`,
    },
    {
      question: `Can I sell ${team.abbreviation} shares before the ${config.championship}?`,
      answer: `Yes. You can trade ${team.fullName} shares any time the market is open. Selling early lets you take profits if ${team.teamName}'s odds improve, or cut losses if they decline. Shares may be temporarily locked during live games.`,
    },
  ]

  const steps = [
    {
      title: 'Get the app',
      desc: 'Free on iOS and Android. Start with 1,000 Sporty Coins, play money with no cash value.',
    },
    {
      title: `Buy ${team.abbreviation} shares`,
      desc: `Current price: ${priceStr} per share. Buy up to 500 shares.`,
    },
    {
      title: `Collect if they win the ${config.championship}`,
      desc: `Each share pays 100 SC if the ${team.teamName} win it all. That is a potential return of ${payoutMultiple} at today's price.`,
    },
  ]

  return (
    <div className="bg-background">
      {/* Team header band */}
      <header className="text-white" style={{ backgroundColor: teamColor }}>
        <div className="mx-auto w-full max-w-2xl px-6 pb-8 pt-4">
          <Link
            href={`/teams/${sport}`}
            className="-ml-3 inline-flex h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-white/90 hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {config.name} Teams
          </Link>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="rounded-sm bg-white/15 px-2 py-0.5 font-mono text-[11px] tracking-wide">
              {config.name}
            </span>
            <span className="rounded-sm bg-white/15 px-2 py-0.5 font-mono text-[11px] tracking-wide">
              {team.abbreviation}
            </span>
            {team.isLocked && (
              <span className="inline-flex items-center gap-1 rounded-sm bg-white/15 px-2 py-0.5 text-xs font-semibold">
                <Lock className="size-3" aria-hidden="true" />
                Locked
              </span>
            )}
          </div>
          <h1 className="mt-3 text-4xl font-extrabold leading-tight tracking-[-0.045em]">
            {team.fullName}
          </h1>
          <div className="mt-4" aria-label={`Current price ${priceStr}`}>
            <p className="text-5xl font-extrabold tracking-[-0.045em]">
              <Coins
                value={team.currentPrice}
                decimals={2}
                coinClassName="text-white"
              />
            </p>
            <div
              className="mt-3 flex flex-wrap items-center gap-2"
              aria-live="polite"
            >
              <Badge variant={changeVariant} className="text-xs">
                <Coins value={priceChange} decimals={2} signed />
              </Badge>
              <Badge variant={changeVariant} className="text-xs">
                {priceChangePercent > 0
                  ? '+'
                  : priceChangePercent < 0
                    ? '−'
                    : ''}
                {Math.abs(priceChangePercent).toFixed(2)}%
              </Badge>
              <span className="font-mono text-xs text-white/80">
                past {timeRange.toUpperCase()}
              </span>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-2xl space-y-8 px-6 py-8">
        {/* Chart */}
        <section aria-label="Price chart">
          {isChartLoading ? (
            <div className="h-[280px] w-full animate-pulse rounded-xl bg-surface" />
          ) : chartData.length === 0 ? (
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

        {/* Trading lives in the app */}
        <section
          aria-label="Get the app"
          className="space-y-4 rounded-xl bg-surface p-6 text-center"
        >
          <p className="text-2xl font-extrabold tracking-[-0.045em]">
            Back the {team.teamName} in the app.
          </p>
          <p className="text-sm text-text-2">
            Start with 1,000 Sporty Coins. Free play money, no cash value.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <a
              href={APP_STORE_URL}
              className="inline-flex h-14 flex-1 items-center justify-center rounded-lg px-7 text-base font-semibold text-white hover:opacity-90"
              style={{ backgroundColor: teamColor }}
            >
              Download on the App Store
            </a>
            <a
              href={PLAY_STORE_URL}
              className="inline-flex h-14 flex-1 items-center justify-center rounded-lg bg-background px-7 text-base font-semibold text-foreground hover:bg-border"
            >
              Get it on Google Play
            </a>
          </div>
        </section>

        {/* Stats row */}
        <section
          aria-label="Key statistics"
          className="grid grid-cols-3 gap-4 border-t border-border pt-8"
        >
          <div>
            <p className={EYEBROW}>{config.championship} odds</p>
            <p className="mt-1 text-xl font-extrabold">{oddsStr}</p>
          </div>
          <div>
            <p className={EYEBROW}>Payout if champion</p>
            <div className="mt-1 flex items-center gap-1.5">
              <Trophy className="size-4 text-text-3" aria-hidden="true" />
              <p className="text-xl font-extrabold">
                <Coins value={100} />
                <span className="text-sm font-semibold text-text-2">
                  /share
                </span>
              </p>
            </div>
          </div>
          <div>
            <p className={EYEBROW}>Last updated</p>
            <p className="mt-1 text-sm font-medium text-text-2">
              {lastUpdatedFormatted}
            </p>
          </div>
        </section>

        {/* How to play */}
        <section className="space-y-4 border-t border-border pt-8">
          <h2 className="text-2xl font-extrabold tracking-[-0.045em]">
            How to Trade {team.abbreviation} Shares
          </h2>
          <ol className="space-y-4" aria-label="Trading steps">
            {steps.map(({ title, desc }, i) => (
              <li key={title} className="flex gap-4">
                <div
                  className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-ink font-mono text-sm font-semibold text-on-ink"
                  aria-hidden="true"
                >
                  {i + 1}
                </div>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="text-sm text-text-2">{desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* About */}
        <section className="space-y-2 border-t border-border pt-8">
          <h2 className="text-2xl font-extrabold tracking-[-0.045em]">
            About the {team.fullName}
          </h2>
          <p className="text-sm leading-relaxed text-text-2">
            The {team.fullName} are a professional {sportDesc} team competing in
            the {config.fullName} ({config.name}). On Sporty Stocks,{' '}
            {team.abbreviation} shares are priced from their real-time{' '}
            {config.championship} championship odds. A share costs {priceStr}{' '}
            right now, reflecting a {oddsStr} chance of winning. If the{' '}
            {team.teamName} win the {config.championship}, each share pays 100
            SC, a potential upside of {payoutMultiple} at today&apos;s price.
          </p>
        </section>

        {/* FAQ */}
        <section className="space-y-2 border-t border-border pt-8">
          <h2 className="text-2xl font-extrabold tracking-[-0.045em]">
            Frequently Asked Questions
          </h2>
          <div role="list">
            {faqs.map((faq) => (
              <FaqItem
                key={faq.question}
                question={faq.question}
                answer={faq.answer}
              />
            ))}
          </div>
        </section>

        {/* Related teams */}
        <section className="space-y-3 border-t border-border pt-8">
          <h2 className="text-2xl font-extrabold tracking-[-0.045em]">
            Other {config.name} Teams
          </h2>
          <p className="text-sm text-text-2">
            See every {config.name} team and its current {config.championship}{' '}
            odds.
          </p>
          <Link
            href={`/teams/${sport}`}
            className="inline-flex h-11 items-center rounded-lg bg-surface px-5 text-sm font-semibold hover:bg-border"
          >
            View All {config.name} Teams
          </Link>
        </section>
      </div>
    </div>
  )
}

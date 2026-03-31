'use client'

import * as React from 'react'
import Link from 'next/link'
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ArrowLeft, Trophy, Lock, ChevronDown, ChevronUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart'
import { TeamAvatar } from '@/components/team-avatar'
import { TradeDialog } from '@/components/trade-dialog'
import {
  type SerializedTeamWithPricing,
  type TeamWithPricing,
  type PriceHistoryPoint,
} from '@/app/market/actions'
import { createClient } from '@/lib/supabase/client'
import {
  getHoldingForTeam,
  type SerializedHolding,
} from '@/app/market/trade-actions'
import { getCurrentUserData } from '@/app/actions/user'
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

function toTeamWithPricing(s: SerializedTeamWithPricing): TeamWithPricing {
  return {
    ...s,
    lastUpdated: new Date(s.lastUpdated),
    lockedUntil: s.lockedUntil ? new Date(s.lockedUntil) : undefined,
  }
}

const chartConfig = {
  price: {
    label: 'Price',
    color: 'var(--primary)',
  },
} satisfies ChartConfig

function FaqItem({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = React.useState(false)
  return (
    <div className="border-b border-border last:border-0">
      <button
        className="flex w-full items-center justify-between py-4 text-left text-sm font-medium hover:text-foreground/80 transition-colors"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span>{question}</span>
        {open ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
        )}
      </button>
      {open && (
        <p className="pb-4 text-sm text-muted-foreground leading-relaxed">
          {answer}
        </p>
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
  const [tradeDialogOpen, setTradeDialogOpen] = React.useState(false)
  const [tradeMode, setTradeMode] = React.useState<'buy' | 'sell'>('buy')
  const [holding, setHolding] = React.useState<SerializedHolding | null>(null)
  const [userBalance, setUserBalance] = React.useState(0)
  const [isLoggedIn, setIsLoggedIn] = React.useState<boolean | null>(null)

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

  React.useEffect(() => {
    let cancelled = false
    async function fetchUserData() {
      const userData = await getCurrentUserData()
      if (cancelled) return
      setIsLoggedIn(userData !== null)
      setUserBalance(userData?.balance ?? 0)
      if (userData) {
        const holdingData = await getHoldingForTeam(team.id)
        if (!cancelled) setHolding(holdingData)
      }
    }
    fetchUserData()
    return () => {
      cancelled = true
    }
  }, [team.id])

  const handleTradeSuccess = React.useCallback(async () => {
    const [holdingData, userData] = await Promise.all([
      getHoldingForTeam(team.id),
      getCurrentUserData(),
    ])
    setHolding(holdingData)
    setUserBalance(userData?.balance ?? 0)
  }, [team.id])

  const { priceChange, priceChangePercent, isPositive } = React.useMemo(() => {
    if (chartData.length === 0 || !chartData[0]) {
      return { priceChange: 0, priceChangePercent: 0, isPositive: true }
    }
    const oldestPrice = chartData[0].price
    const change = team.currentPrice - oldestPrice
    const changePct = oldestPrice > 0 ? (change / oldestPrice) * 100 : 0
    return {
      priceChange: change,
      priceChangePercent: changePct,
      isPositive: change >= 0,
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

  const chartColor = isPositive
    ? 'var(--color-success, #22c55e)'
    : 'var(--color-destructive, #ef4444)'

  const changeColorClass = isPositive ? 'text-green-500' : 'text-red-500'

  const lastUpdatedFormatted = new Date(team.lastUpdated).toLocaleDateString(
    'en-US',
    { month: 'short', day: 'numeric' }
  )

  const oddsStr = `${(team.championshipProbability * 100).toFixed(1)}%`
  const priceStr = `$${team.currentPrice.toFixed(2)}`

  const faqs = [
    {
      question: `What is the current ${team.fullName} stock price?`,
      answer: `The current ${team.fullName} stock price is ${priceStr} per share on Sporty Stocks. This price reflects their implied ${config.championship} championship probability of ${oddsStr}. Prices update in real time as odds change.`,
    },
    {
      question: `What are ${team.fullName}'s ${config.championship} odds?`,
      answer: `${team.fullName} currently have a ${oddsStr} implied probability of winning the ${config.championship}, based on real-time sports betting market data. Their stock price of ${priceStr} reflects these odds — a higher price means a stronger championship contender.`,
    },
    {
      question: `What happens if ${team.fullName} win the ${config.championship}?`,
      answer: `If ${team.fullName} win the ${config.championship}, each share pays out $100. At the current price of ${priceStr}, that represents a potential return of ${payoutMultiple}. This is the maximum payout — you can also sell shares at any time before the final.`,
    },
    {
      question: `How does ${team.abbreviation} stock work?`,
      answer: `${team.abbreviation} shares represent a prediction on ${team.fullName} winning the ${config.championship}. You buy shares with play money ($10,000 starting balance — free, no credit card). The price moves as odds change throughout the season. Win $100 per share if ${team.teamName} win it all, or sell early to lock in gains.`,
    },
    {
      question: `Can I sell ${team.abbreviation} shares before the ${config.championship}?`,
      answer: `Yes. You can trade ${team.fullName} shares any time the market is open. Selling early lets you take profits if ${team.teamName}'s odds improve, or cut losses if they decline. Shares may be temporarily locked during live games.`,
    },
  ]

  return (
    <div className="min-h-screen bg-background">
      <div className="container max-w-2xl mx-auto px-4 py-8 space-y-6">
        {/* Back navigation */}
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href={`/teams/${sport}`}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {config.name} Teams
          </Link>
        </Button>

        {/* Team header */}
        <header className="flex items-center gap-4">
          <TeamAvatar
            ticker={team.abbreviation}
            color={team.color}
            size="lg"
            alt={`${team.fullName} logo`}
          />
          <div>
            <h1 className="text-2xl font-bold leading-tight">
              {team.fullName}
            </h1>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <Badge variant="outline">{team.abbreviation}</Badge>
              <Badge variant="secondary">{config.name}</Badge>
              {team.isLocked && (
                <Badge
                  variant="destructive"
                  className="flex items-center gap-1"
                >
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Locked
                </Badge>
              )}
            </div>
          </div>
        </header>

        {/* Price display */}
        <div aria-label={`Current price ${priceStr}`}>
          <p className="text-5xl font-bold tracking-tight">{priceStr}</p>
          <p
            className={`text-base font-medium mt-1 ${changeColorClass}`}
            aria-live="polite"
          >
            {isPositive ? '+' : ''}${Math.abs(priceChange).toFixed(2)} (
            {isPositive ? '+' : ''}
            {priceChangePercent.toFixed(2)}%)
            <span className="text-muted-foreground font-normal ml-2">
              past {timeRange.toUpperCase()}
            </span>
          </p>
        </div>

        {/* Chart */}
        <section aria-label="Price chart">
          {isChartLoading ? (
            <div className="w-full h-[280px] rounded-lg bg-muted animate-pulse" />
          ) : chartData.length === 0 ? (
            <div className="flex items-center justify-center h-[280px] text-muted-foreground text-sm">
              No historical data available
            </div>
          ) : (
            <ChartContainer
              config={chartConfig}
              className="aspect-auto h-[280px] w-full"
            >
              <AreaChart data={chartDataWithCurrent}>
                <defs>
                  <linearGradient
                    id="fillTeamPrice"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="5%"
                      stopColor={chartColor}
                      stopOpacity={0.25}
                    />
                    <stop offset="95%" stopColor={chartColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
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
                  tickFormatter={(value) => `$${Number(value).toFixed(0)}`}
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
                      formatter={(value) => `$${Number(value).toFixed(2)}`}
                      indicator="dot"
                    />
                  }
                />
                <Area
                  dataKey="price"
                  type="monotone"
                  fill="url(#fillTeamPrice)"
                  stroke={chartColor}
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ChartContainer>
          )}

          {/* Time range buttons */}
          <div
            className="flex gap-1 mt-3"
            role="group"
            aria-label="Select time range"
          >
            {(['7d', '30d', '90d'] as const).map((range) => (
              <Button
                key={range}
                variant={timeRange === range ? 'secondary' : 'ghost'}
                size="sm"
                className="text-xs font-semibold uppercase"
                onClick={() => setTimeRange(range)}
                aria-pressed={timeRange === range}
              >
                {range.toUpperCase()}
              </Button>
            ))}
          </div>
        </section>

        {/* Lock notice */}
        {team.isLocked && (
          <div
            className="rounded-lg border border-yellow-500 bg-amber-500/10 p-4"
            role="alert"
          >
            <div className="flex items-start gap-3">
              <div className="rounded-full bg-amber-500/20 p-1">
                <Lock className="h-5 w-5 text-amber-500" aria-hidden="true" />
              </div>
              <div>
                <p className="font-semibold text-amber-500">Trading Locked</p>
                <p className="mt-1 text-sm text-amber-600 dark:text-amber-400">
                  {team.lockReason ||
                    'Trading is currently locked for this team'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Auth-conditional trade section */}
        {isLoggedIn === null ? (
          <div className="flex gap-3" aria-label="Loading trade options">
            <div className="h-14 flex-1 rounded-xl bg-muted animate-pulse" />
            <div className="h-14 flex-1 rounded-xl bg-muted animate-pulse" />
          </div>
        ) : isLoggedIn ? (
          <section aria-label="Trade" className="space-y-4">
            {holding && holding.quantity > 0 && (
              <div className="rounded-xl bg-muted/40 border border-border p-4">
                <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">
                  Your position
                </p>
                <p className="text-xl font-bold">
                  {holding.quantity}{' '}
                  {holding.quantity === 1 ? 'share' : 'shares'}
                </p>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Avg cost ${holding.averageCost.toFixed(2)} &bull; Value $
                  {(holding.quantity * team.currentPrice).toFixed(2)}
                </p>
              </div>
            )}
            <div className="flex gap-3">
              <Button
                size="lg"
                variant="success"
                className="flex-1 h-14 text-base rounded-xl font-semibold"
                disabled={team.isLocked}
                onClick={() => {
                  setTradeMode('buy')
                  setTradeDialogOpen(true)
                }}
              >
                Buy
              </Button>
              <Button
                size="lg"
                variant="destructive"
                className="flex-1 h-14 text-base rounded-xl font-semibold"
                disabled={team.isLocked || !holding || holding.quantity === 0}
                onClick={() => {
                  setTradeMode('sell')
                  setTradeDialogOpen(true)
                }}
              >
                Sell
              </Button>
            </div>
          </section>
        ) : (
          <section
            aria-label="Sign up to trade"
            className="rounded-2xl border border-border bg-card p-6 text-center space-y-4"
          >
            <p className="text-xl font-bold">
              Start Trading {team.abbreviation}
            </p>
            <p className="text-muted-foreground text-sm">
              Get $10,000 in play money instantly. No credit card required.
            </p>
            <Button
              asChild
              size="lg"
              className="w-full h-14 rounded-xl text-base font-semibold"
            >
              <Link href="/sign-up">Create Free Account</Link>
            </Button>
            <p className="text-xs text-muted-foreground">
              Already have an account?{' '}
              <Link
                href="/sign-in"
                className="text-primary underline underline-offset-2"
              >
                Sign in
              </Link>
            </p>
          </section>
        )}

        {/* Stats row, How to Trade, About, FAQ, Related teams — SEO content hidden for authenticated users */}
        {isLoggedIn === false && (
          <>
            <section
              aria-label="Key statistics"
              className="grid grid-cols-3 gap-4 pt-6 border-t border-border"
            >
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">
                  {config.championship} Odds
                </p>
                <p className="text-xl font-bold mt-1">{oddsStr}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">
                  Payout if Champion
                </p>
                <div className="flex items-center gap-1 mt-1">
                  <Trophy
                    className="h-4 w-4 text-yellow-500"
                    aria-hidden="true"
                  />
                  <p className="text-xl font-bold">$100/share</p>
                </div>
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">
                  Last Updated
                </p>
                <p className="text-sm font-medium mt-1 text-muted-foreground">
                  {lastUpdatedFormatted}
                </p>
              </div>
            </section>

            {/* How to trade */}
            <section className="pt-6 border-t border-border space-y-4">
              <h2 className="text-lg font-semibold">
                How to Trade {team.abbreviation} Shares
              </h2>
              <ol className="space-y-4" aria-label="Trading steps">
                {[
                  {
                    title: 'Sign up for free',
                    desc: 'Get $10,000 in play money instantly. No credit card required.',
                  },
                  {
                    title: `Buy ${team.abbreviation} shares`,
                    desc: `Current price: ${priceStr} per share. Buy as many as you like up to 500 shares.`,
                  },
                  {
                    title: `Win if they win the ${config.championship}`,
                    desc: `Each share pays out $100 if ${team.fullName} win the championship — a potential return of ${payoutMultiple} at today's price.`,
                  },
                ].map(({ title, desc }, i) => (
                  <li key={i} className="flex gap-4">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold"
                      aria-hidden="true"
                    >
                      {i + 1}
                    </div>
                    <div>
                      <p className="font-medium">{title}</p>
                      <p className="text-sm text-muted-foreground">{desc}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            {/* About */}
            <section className="pt-6 border-t border-border space-y-2">
              <h2 className="text-lg font-semibold">About {team.fullName}</h2>
              <p className="text-muted-foreground text-sm leading-relaxed">
                The {team.fullName} are a professional {sportDesc} team
                competing in the {config.fullName} ({config.name}). On Sporty
                Stocks, {team.abbreviation} shares are priced based on their
                real-time {config.championship} championship odds. A share
                currently costs {priceStr}, reflecting a {oddsStr} probability
                of winning. If {team.teamName} win the {config.championship},
                each share pays out $100 — a potential upside of{' '}
                {payoutMultiple} at today&apos;s price.
              </p>
            </section>

            {/* FAQ — GEO optimized */}
            <section className="pt-6 border-t border-border space-y-2">
              <h2 className="text-lg font-semibold">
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
            <section className="pt-6 border-t border-border space-y-3">
              <h2 className="text-lg font-semibold">
                Other {config.name} Teams
              </h2>
              <p className="text-sm text-muted-foreground">
                Explore other {config.name} teams and their current{' '}
                {config.championship} odds on Sporty Stocks.
              </p>
              <Button asChild variant="outline">
                <Link href={`/teams/${sport}`}>
                  View All {config.name} Teams
                </Link>
              </Button>
            </section>
          </>
        )}
      </div>

      {/* Trade dialog */}
      <TradeDialog
        mode={tradeMode}
        team={toTeamWithPricing(team)}
        currentHolding={holding}
        userBalance={userBalance}
        open={tradeDialogOpen}
        onOpenChange={setTradeDialogOpen}
        onSuccess={handleTradeSuccess}
      />
    </div>
  )
}

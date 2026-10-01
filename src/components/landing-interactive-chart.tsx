'use client'

import * as React from 'react'
import Link from 'next/link'
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts'
import { formatCoinsText, formatPercent } from '@sporty/brand'

import { Coins } from '@/components/coin'
import { TeamAvatar } from '@/components/team-avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import {
  getTeamPriceHistory,
  type PriceHistoryPoint,
} from '@/lib/services/market-data'

interface LandingInteractiveChartProps {
  teamId: string
  teamName: string
  teamTicker: string
  teamColor: string
  currentPrice: number
}

export function LandingInteractiveChart({
  teamId,
  teamName,
  teamTicker,
  teamColor,
  currentPrice,
}: LandingInteractiveChartProps) {
  const [timeRange] = React.useState<'7d'>('7d')
  const [chartData, setChartData] = React.useState<PriceHistoryPoint[]>([])
  const [isLoading, setIsLoading] = React.useState(true)

  // Fetch real historical data based on time range
  React.useEffect(() => {
    async function fetchData() {
      setIsLoading(true)
      const days = 7
      const data = await getTeamPriceHistory(teamId, days)
      setChartData(data)
      setIsLoading(false)
    }

    fetchData()
  }, [teamId, timeRange])

  // Add current price to chart data
  const chartDataWithCurrent = React.useMemo(() => {
    if (chartData.length === 0) {
      return []
    }

    return [
      ...chartData,
      {
        date: new Date().toISOString(),
        price: currentPrice,
      },
    ]
  }, [chartData, currentPrice])

  // Direction over the window decides the line color: gain or loss, nothing else.
  const startPrice = chartDataWithCurrent[0]?.price ?? currentPrice
  const changePercent =
    startPrice > 0 ? ((currentPrice - startPrice) / startPrice) * 100 : 0
  const isUp = changePercent >= 0

  const chartConfig = {
    price: {
      label: 'Price',
      color: isUp ? 'var(--gain)' : 'var(--loss)',
    },
  } satisfies ChartConfig

  // Calculate Y-axis domain
  const yAxisDomain = React.useMemo((): [number, number] | ['auto', 'auto'] => {
    if (chartDataWithCurrent.length === 0) {
      return ['auto', 'auto']
    }

    const prices = chartDataWithCurrent.map((d) => d.price)
    const minPrice = Math.min(...prices)
    const maxPrice = Math.max(...prices)

    const padding = (maxPrice - minPrice) * 0.05
    const domainMin = Math.max(0, minPrice - padding)
    const domainMax = maxPrice + padding

    return [domainMin, domainMax]
  }, [chartDataWithCurrent])

  return (
    <div className="flex flex-col gap-6 rounded-xl bg-surface p-6 text-left">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <TeamAvatar ticker={teamTicker} color={teamColor} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-lg font-bold tracking-[-0.02em]">
              {teamName}
            </p>
            <p className="font-mono text-xs uppercase tracking-[0.12em] text-text-3">
              {teamTicker}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Coins
            value={currentPrice}
            decimals={2}
            className="text-3xl font-extrabold leading-none tracking-[-0.045em]"
          />
          {chartData.length > 0 && (
            <div className="flex items-center gap-2">
              <Badge variant={isUp ? 'gain' : 'loss'}>
                {formatPercent(changePercent)}
              </Badge>
              <span className="font-mono text-xs uppercase text-text-3">
                7D
              </span>
            </div>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="flex h-[250px] items-center justify-center">
          <p className="text-text-3">Loading chart…</p>
        </div>
      ) : chartData.length === 0 ? (
        <div className="flex h-[250px] items-center justify-center">
          <p className="text-text-3">No price history yet</p>
        </div>
      ) : (
        <ChartContainer
          config={chartConfig}
          className="aspect-auto h-[250px] w-full"
        >
          <LineChart data={chartDataWithCurrent}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={32}
              tickFormatter={(value) => {
                const date = new Date(value)
                return date.toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                })
              }}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              width={68}
              // Team prices span a few coins, so whole numbers repeat; show cents.
              tickFormatter={(value: number) =>
                formatCoinsText(value, { decimals: 2 })
              }
              domain={yAxisDomain}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  labelFormatter={(value) => {
                    return new Date(value).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })
                  }}
                  formatter={(value) =>
                    formatCoinsText(value as number, { decimals: 2 })
                  }
                  indicator="dot"
                />
              }
            />
            <Line
              dataKey="price"
              type="monotone"
              stroke="var(--color-price)"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ChartContainer>
      )}

      <div className="flex w-full gap-3">
        <Button asChild size="lg" className="flex-1">
          <Link href="/app">Buy</Link>
        </Button>
        <Button
          asChild
          size="lg"
          variant="secondary"
          className="flex-1 bg-background hover:bg-border"
        >
          <Link href="/app">Sell</Link>
        </Button>
      </div>
    </div>
  )
}

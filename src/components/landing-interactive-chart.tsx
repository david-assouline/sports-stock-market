'use client'

import * as React from 'react'
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart'
import { TeamAvatar } from '@/components/team-avatar'
import Link from 'next/link'
import {
  getTeamPriceHistory,
  type PriceHistoryPoint,
} from '@/app/market/actions'

const chartConfig = {
  price: {
    label: 'Price',
    color: 'var(--primary)',
  },
} satisfies ChartConfig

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
  const [timeRange, setTimeRange] = React.useState<'7d' | '30d' | '90d'>('30d')
  const [chartData, setChartData] = React.useState<PriceHistoryPoint[]>([])
  const [isLoading, setIsLoading] = React.useState(true)

  // Fetch real historical data based on time range
  React.useEffect(() => {
    async function fetchData() {
      setIsLoading(true)
      const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90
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

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)
  }

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <TeamAvatar ticker={teamTicker} color={teamColor} size="lg" />
            <div>
              <CardTitle>
                {teamName} ({teamTicker})
              </CardTitle>
            </div>
          </div>
          <div className="flex gap-1">
            <Button
              variant={timeRange === '7d' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTimeRange('7d')}
            >
              7D
            </Button>
            <Button
              variant={timeRange === '30d' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTimeRange('30d')}
            >
              30D
            </Button>
            <Button
              variant={timeRange === '90d' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTimeRange('90d')}
            >
              90D
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-2 pt-0 sm:px-6">
        {isLoading ? (
          <div className="flex items-center justify-center h-[250px]">
            <p className="text-muted-foreground">Loading chart data...</p>
          </div>
        ) : chartData.length === 0 ? (
          <div className="flex items-center justify-center h-[250px]">
            <p className="text-muted-foreground">
              No historical data available
            </p>
          </div>
        ) : (
          <ChartContainer
            config={chartConfig}
            className="aspect-auto h-[250px] w-full"
          >
            <AreaChart data={chartDataWithCurrent}>
              <defs>
                <linearGradient
                  id="fillPriceLanding"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="5%"
                    stopColor="var(--color-price)"
                    stopOpacity={0.8}
                  />
                  <stop
                    offset="95%"
                    stopColor="var(--color-price)"
                    stopOpacity={0.1}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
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
                tickFormatter={(value) => `$${value.toFixed(0)}`}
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
                    formatter={(value) => formatCurrency(value as number)}
                    indicator="dot"
                  />
                }
              />
              <Area
                dataKey="price"
                type="monotone"
                fill="url(#fillPriceLanding)"
                stroke="var(--color-price)"
                strokeWidth={2}
              />
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>
      <CardFooter className="flex-col gap-4 text-sm pt-4">
        {/* Buy/Sell Buttons */}
        <div className="flex w-full gap-4">
          <Button
            asChild
            size="lg"
            variant="success"
            className="flex-1 h-14 text-lg font-semibold"
          >
            <Link href="/sign-up">Buy</Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="destructive"
            className="flex-1 h-14 text-lg font-semibold"
          >
            <Link href="/sign-up">Sell</Link>
          </Button>
        </div>
      </CardFooter>
    </Card>
  )
}

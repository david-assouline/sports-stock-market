'use client'

import * as React from 'react'
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart'
import type { TeamWithPricing } from '@/app/market/actions'

interface StockDetailProps {
  team: TeamWithPricing
}

// Generate mock historical data based on current price
function generateHistoricalData(currentPrice: number, days: number = 30) {
  const data = []
  const endDate = new Date()

  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(endDate)
    date.setDate(date.getDate() - i)

    // Generate somewhat realistic price movement
    const variance = currentPrice * 0.05 // 5% variance
    const randomChange = (Math.random() - 0.5) * variance
    const price = currentPrice + randomChange

    data.push({
      date: date.toISOString().split('T')[0],
      price: Math.max(0, price),
    })
  }

  return data
}

const chartConfig = {
  price: {
    label: 'Price',
    color: 'var(--primary)',
  },
} satisfies ChartConfig

export function StockDetail({ team }: StockDetailProps) {
  const [timeRange, setTimeRange] = React.useState<'7d' | '30d' | '90d'>('30d')
  const isPositive = team.priceChange >= 0

  // Generate chart data based on time range
  const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90
  const chartData = React.useMemo(
    () => generateHistoricalData(team.currentPrice, days),
    [team.currentPrice, days]
  )

  return (
    <div className="px-2 py-6 border-t border-border">
      <div className="space-y-6">
        {/* Chart */}
        <Card>
          <CardHeader className="pb-4">
            <div className="flex items-start justify-between">
              <div>
                <CardTitle className="text-xl">
                  {team.fullName} ({team.abbreviation})
                </CardTitle>
                <CardDescription className="mt-1">
                  <span className="text-2xl font-bold text-foreground">
                    ${team.currentPrice.toFixed(2)}
                  </span>
                  <span
                    className={`ml-2 text-sm font-medium ${isPositive ? 'text-success' : 'text-destructive'}`}
                  >
                    {isPositive ? '+' : ''}$
                    {Math.abs(team.priceChange).toFixed(2)} (
                    {isPositive ? '+' : ''}
                    {team.priceChangePercent.toFixed(2)}%)
                  </span>
                </CardDescription>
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
            <ChartContainer
              config={chartConfig}
              className="aspect-auto h-[250px] w-full"
            >
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="fillPrice" x1="0" y1="0" x2="0" y2="1">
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
                      formatter={(value) => {
                        return `$${Number(value).toFixed(2)}`
                      }}
                      indicator="dot"
                    />
                  }
                />
                <Area
                  dataKey="price"
                  type="monotone"
                  fill="url(#fillPrice)"
                  stroke="var(--color-price)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* Buy/Sell Buttons */}
        <div className="flex gap-4">
          <Button
            size="lg"
            className="flex-1 h-14 text-lg font-semibold dark:bg-sucess bg-success hover:bg-success/90 text-white"
          >
            Buy
          </Button>
          <Button
            size="lg"
            variant="destructive"
            className="flex-1 h-14 text-lg font-semibold"
          >
            Sell
          </Button>
        </div>
      </div>
    </div>
  )
}

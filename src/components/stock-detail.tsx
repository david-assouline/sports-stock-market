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
import {
  type TeamWithPricing,
  type PriceHistoryPoint,
  getTeamPriceHistory,
} from '@/app/market/actions'
import {
  getHoldingForTeam,
  type SerializedHolding,
} from '@/app/market/trade-actions'
import { getCurrentUserData } from '@/app/actions/user'
import { TradeDialog } from '@/components/trade-dialog'

interface StockDetailProps {
  team: TeamWithPricing
}

const chartConfig = {
  price: {
    label: 'Price',
    color: 'var(--primary)',
  },
} satisfies ChartConfig

export function StockDetail({ team }: StockDetailProps) {
  const [timeRange, setTimeRange] = React.useState<'7d' | '30d' | '90d'>('7d')
  const [chartData, setChartData] = React.useState<PriceHistoryPoint[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [tradeDialogOpen, setTradeDialogOpen] = React.useState(false)
  const [tradeMode, setTradeMode] = React.useState<'buy' | 'sell'>('buy')
  const [holding, setHolding] = React.useState<SerializedHolding | null>(null)
  const [userBalance, setUserBalance] = React.useState(0)

  // Fetch real historical data when component mounts or timeRange changes
  React.useEffect(() => {
    async function fetchData() {
      setIsLoading(true)
      const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90
      const data = await getTeamPriceHistory(team.id, days)
      setChartData(data)
      setIsLoading(false)
    }

    fetchData()
  }, [team.id, timeRange])

  // Fetch user's holding and balance
  React.useEffect(() => {
    async function fetchUserData() {
      const [holdingData, userData] = await Promise.all([
        getHoldingForTeam(team.id),
        getCurrentUserData(),
      ])
      setHolding(holdingData)
      setUserBalance(userData?.balance ?? 0)
    }

    fetchUserData()
  }, [team.id])

  // Handle trade success - refresh holding and balance
  const handleTradeSuccess = React.useCallback(async () => {
    const [holdingData, userData] = await Promise.all([
      getHoldingForTeam(team.id),
      getCurrentUserData(),
    ])
    setHolding(holdingData)
    setUserBalance(userData?.balance ?? 0)
  }, [team.id])

  // Calculate price change based on time range
  const { priceChange, priceChangePercent, isPositive } = React.useMemo(() => {
    if (chartData.length === 0 || !chartData[0]) {
      return {
        priceChange: 0,
        priceChangePercent: 0,
        isPositive: true,
      }
    }

    // First price in range (oldest) vs current price
    const oldestPrice = chartData[0].price
    const currentPrice = team.currentPrice
    const change = currentPrice - oldestPrice
    const changePercent = oldestPrice > 0 ? (change / oldestPrice) * 100 : 0

    return {
      priceChange: change,
      priceChangePercent: changePercent,
      isPositive: change >= 0,
    }
  }, [chartData, team.currentPrice])

  // Add current price to chart data
  const chartDataWithCurrent = React.useMemo(() => {
    if (chartData.length === 0) {
      return []
    }

    // Add current price as the latest data point
    return [
      ...chartData,
      {
        date: new Date().toISOString(),
        price: team.currentPrice,
      },
    ]
  }, [chartData, team.currentPrice])

  // Calculate Y-axis domain to zoom in on price range (including current price)
  const yAxisDomain = React.useMemo((): [number, number] | ['auto', 'auto'] => {
    if (chartDataWithCurrent.length === 0) {
      return ['auto', 'auto']
    }

    const prices = chartDataWithCurrent.map((d) => d.price)
    const minPrice = Math.min(...prices)
    const maxPrice = Math.max(...prices)

    // Add 5% padding above and below for visual breathing room
    const padding = (maxPrice - minPrice) * 0.05
    const domainMin = Math.max(0, minPrice - padding)
    const domainMax = maxPrice + padding

    return [domainMin, domainMax]
  }, [chartDataWithCurrent])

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
                    {isPositive ? '+' : ''}${Math.abs(priceChange).toFixed(2)} (
                    {isPositive ? '+' : ''}
                    {priceChangePercent.toFixed(2)}%)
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
            {isLoading ? (
              <div className="flex items-center justify-center h-[250px]">
                <p className="text-muted-foreground">Loading chart data...</p>
              </div>
            ) : chartData.length === 0 ? (
              <div className="flex items-center justify-center h-[250px]">
                <p className="text-muted-foreground">
                  No historical data available for this time range
                </p>
              </div>
            ) : (
              <ChartContainer
                config={chartConfig}
                className="aspect-auto h-[250px] w-full"
              >
                <AreaChart data={chartDataWithCurrent}>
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
            )}
          </CardContent>
        </Card>

        {/* Lock Notice */}
        {team.isLocked && (
          <div className="rounded-lg border border-yellow-500 bg-amber-500/10 p-4">
            <div className="flex items-start gap-3">
              <div className="rounded-full bg-amber-500/20 p-1">
                <svg
                  className="h-5 w-5 text-amber-500"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                  />
                </svg>
              </div>
              <div className="flex-1">
                <div className="font-semibold text-amber-500">
                  Trading Locked
                </div>
                <p className="mt-1 text-sm text-amber-600 dark:text-amber-400">
                  {team.lockReason ||
                    'Trading is currently locked for this team'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Buy/Sell Buttons */}
        <div className="flex gap-4">
          <Button
            size="lg"
            variant="success"
            className="flex-1 h-14 text-lg font-semibold"
            onClick={() => {
              setTradeMode('buy')
              setTradeDialogOpen(true)
            }}
            disabled={team.isLocked}
          >
            Buy
          </Button>
          <Button
            size="lg"
            variant="destructive"
            className="flex-1 h-14 text-lg font-semibold"
            onClick={() => {
              setTradeMode('sell')
              setTradeDialogOpen(true)
            }}
            disabled={team.isLocked || !holding || holding.quantity === 0}
          >
            Sell
          </Button>
        </div>

        {/* Trade Dialog */}
        <TradeDialog
          mode={tradeMode}
          team={team}
          currentHolding={holding}
          userBalance={userBalance}
          open={tradeDialogOpen}
          onOpenChange={setTradeDialogOpen}
          onSuccess={handleTradeSuccess}
        />
      </div>
    </div>
  )
}

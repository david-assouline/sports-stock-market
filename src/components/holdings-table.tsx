'use client'

import { Fragment, useState, useEffect, useCallback } from 'react'
import {
  IconTrendingUp,
  IconTrendingDown,
  IconChevronRight,
  IconChevronDown,
} from '@tabler/icons-react'
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { TeamAvatar } from '@/components/team-avatar'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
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
import { TradeDialog } from '@/components/trade-dialog'
import type {
  SerializedPortfolioHolding,
  PortfolioSummary,
} from '@/app/portfolio/actions'
import type { SparklineData } from '@/app/dashboard/actions'
import {
  getTeamPriceHistory,
  type PriceHistoryPoint,
  type TeamWithPricing,
} from '@/app/market/actions'
import {
  getHoldingForTeam,
  getTeamLockStatus,
  type SerializedHolding,
} from '@/app/market/trade-actions'
import { getCurrentUserData } from '@/app/actions/user'

const chartConfig = {
  price: {
    label: 'Price',
    color: 'var(--primary)',
  },
} satisfies ChartConfig

function Sparkline({ prices, isUp }: { prices: number[]; isUp: boolean }) {
  if (prices.length < 2) return <div className="w-20 h-8" />
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  const range = max - min || 1
  const w = 80
  const h = 32
  const pts = prices
    .map((v, i) => {
      const x = (i / (prices.length - 1)) * w
      const y = h - ((v - min) / range) * (h - 4) - 2
      return `${x},${y}`
    })
    .join(' ')
  return (
    <svg width={w} height={h} className="overflow-visible">
      <polyline
        points={pts}
        fill="none"
        stroke={isUp ? 'var(--primary)' : 'var(--destructive)'}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

interface HoldingsTableProps {
  showHeader?: boolean
  className?: string
  holdings: SerializedPortfolioHolding[]
  summary: PortfolioSummary
  viewOnly?: boolean
  sparklineData?: SparklineData
}

export function HoldingsTable({
  showHeader = true,
  className = '',
  holdings,
  summary,
  viewOnly = false,
  sparklineData,
}: HoldingsTableProps) {
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())
  const [timePeriods, setTimePeriods] = useState<
    Record<string, '7d' | '30d' | '90d'>
  >({})
  const [chartData, setChartData] = useState<
    Record<string, PriceHistoryPoint[]>
  >({})
  const [loadingCharts, setLoadingCharts] = useState<Set<string>>(new Set())
  const [tradeDialogState, setTradeDialogState] = useState<{
    open: boolean
    holdingId: string | null
    mode: 'buy' | 'sell'
  }>({ open: false, holdingId: null, mode: 'buy' })
  const [holdingData, setHoldingData] = useState<
    Record<string, SerializedHolding | null>
  >({})
  const [teamLockStatus, setTeamLockStatus] = useState<
    Record<
      string,
      { isLocked: boolean; lockReason?: string; lockedUntil?: string } | null
    >
  >({})
  const [userBalance, setUserBalance] = useState(0)

  // Fetch user balance on mount
  useEffect(() => {
    async function fetchBalance() {
      const userData = await getCurrentUserData()
      setUserBalance(userData?.balance ?? 0)
    }
    fetchBalance()
  }, [])

  // Fetch chart data when row is expanded or time period changes
  useEffect(() => {
    expandedRows.forEach((holdingId) => {
      const period = timePeriods[holdingId] || '7d'
      const cacheKey = `${holdingId}-${period}`

      // Skip if already loading or already have data
      if (loadingCharts.has(cacheKey) || chartData[cacheKey]) {
        return
      }

      // Find the holding to get teamId
      const holding = holdings.find((h) => h.id === holdingId)
      if (!holding) return

      // Mark as loading
      setLoadingCharts((prev) => new Set(prev).add(cacheKey))

      // Map period to days
      const periodToDays: Record<string, number> = {
        '7d': 7,
        '30d': 30,
        '90d': 90,
      }
      const days = periodToDays[period] || 7

      // Fetch price history, holding data, and lock status
      Promise.all([
        getTeamPriceHistory(holding.teamId, days),
        getHoldingForTeam(holding.teamId),
        getTeamLockStatus(holding.teamId),
      ])
        .then(([data, holdingInfo, lockStatus]) => {
          setChartData((prev) => ({ ...prev, [cacheKey]: data }))
          setHoldingData((prev) => ({ ...prev, [holdingId]: holdingInfo }))
          setTeamLockStatus((prev) => ({ ...prev, [holdingId]: lockStatus }))
          setLoadingCharts((prev) => {
            const next = new Set(prev)
            next.delete(cacheKey)
            return next
          })
        })
        .catch((error) => {
          console.error('Failed to fetch chart data:', error)
          setLoadingCharts((prev) => {
            const next = new Set(prev)
            next.delete(cacheKey)
            return next
          })
        })
    })
  }, [expandedRows, timePeriods, holdings, chartData, loadingCharts])

  const toggleRow = (id: string) => {
    const newExpanded = new Set(expandedRows)
    if (newExpanded.has(id)) {
      newExpanded.delete(id)
    } else {
      newExpanded.add(id)
      if (!timePeriods[id]) {
        setTimePeriods({ ...timePeriods, [id]: '7d' })
      }
    }
    setExpandedRows(newExpanded)
  }

  const setTimePeriod = (id: string, period: '7d' | '30d' | '90d') => {
    setTimePeriods({ ...timePeriods, [id]: period })
  }

  const openTradeDialog = (holdingId: string, mode: 'buy' | 'sell') => {
    setTradeDialogState({ open: true, holdingId, mode })
  }

  const closeTradeDialog = () => {
    setTradeDialogState({ open: false, holdingId: null, mode: 'buy' })
  }

  const handleTradeSuccess = useCallback(async () => {
    // Refresh user balance
    const userData = await getCurrentUserData()
    setUserBalance(userData?.balance ?? 0)

    // Refresh holding data for the current trade
    if (tradeDialogState.holdingId) {
      const holding = holdings.find((h) => h.id === tradeDialogState.holdingId)
      if (holding) {
        const updatedHolding = await getHoldingForTeam(holding.teamId)
        setHoldingData((prev) => ({
          ...prev,
          [tradeDialogState.holdingId!]: updatedHolding,
        }))
      }
    }

    // Note: Holdings table will refresh on next page load
    // For real-time updates, parent component should refetch holdings
  }, [tradeDialogState.holdingId, holdings])

  return (
    <div className={className}>
      {showHeader && (
        <div className="mb-4">
          <h2 className="text-xl font-semibold">Holdings</h2>
          <p className="text-sm text-muted-foreground">
            Your current positions
          </p>
        </div>
      )}
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead className="w-12"></TableHead>
              <TableHead>Team</TableHead>
              <TableHead className="text-right">Quantity</TableHead>
              <TableHead className="text-right">Current Price</TableHead>
              <TableHead className="hidden md:table-cell">7D</TableHead>
              <TableHead className="text-right">Avg Cost</TableHead>
              <TableHead className="text-right">Market Value</TableHead>
              <TableHead className="text-right">Book Cost</TableHead>
              <TableHead className="text-right">Gain/Loss</TableHead>
              <TableHead className="text-right">% Portfolio</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {holdings.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="h-24 text-center">
                  <div className="text-muted-foreground">
                    <p className="font-medium">No holdings yet</p>
                    <p className="text-sm">
                      Start trading to build your portfolio
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              holdings.map((holding) => {
                const isGain = holding.gainLoss > 0
                const isLoss = holding.gainLoss < 0
                const isExpanded = expandedRows.has(holding.id)
                const period = timePeriods[holding.id] || '7d'
                const cacheKey = `${holding.id}-${period}`
                const priceHistory = chartData[cacheKey] || []
                const isLoadingChart = loadingCharts.has(cacheKey)
                const portfolioPercent =
                  summary.totalMarketValue > 0
                    ? (
                        (holding.marketValue / summary.totalMarketValue) *
                        100
                      ).toFixed(2)
                    : '0.00'

                return (
                  <Fragment key={holding.id}>
                    <TableRow>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() => toggleRow(holding.id)}
                        >
                          {isExpanded ? (
                            <IconChevronDown className="size-4" />
                          ) : (
                            <IconChevronRight className="size-4" />
                          )}
                        </Button>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <TeamAvatar
                            ticker={holding.teamAbbreviation}
                            color={holding.teamColor}
                            size="sm"
                          />
                          <div>
                            <div className="font-medium">
                              {holding.teamName}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {holding.sport} • {holding.teamAbbreviation}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {holding.quantity}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        ${holding.currentPrice.toFixed(2)}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {(() => {
                          const prices = sparklineData?.[holding.teamId]
                          if (!prices || prices.length < 2) return null
                          const first = prices[0] ?? 0
                          const last = prices[prices.length - 1] ?? 0
                          return (
                            <Sparkline prices={prices} isUp={last >= first} />
                          )
                        })()}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        ${holding.averageCost.toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        ${holding.marketValue.toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        ${holding.totalCost.toFixed(2)}
                      </TableCell>
                      <TableCell
                        className={`text-right font-medium tabular-nums ${
                          isGain
                            ? 'text-primary'
                            : isLoss
                              ? 'text-destructive'
                              : ''
                        }`}
                      >
                        <div className="flex items-center justify-end gap-1">
                          {isGain ? (
                            <IconTrendingUp className="size-4" />
                          ) : isLoss ? (
                            <IconTrendingDown className="size-4" />
                          ) : null}
                          <span>
                            {isGain ? '+' : ''}${holding.gainLoss.toFixed(2)}
                          </span>
                          <span className="text-xs">
                            ({isGain ? '+' : ''}
                            {holding.gainLossPercent.toFixed(2)}%)
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {portfolioPercent}%
                      </TableCell>
                    </TableRow>
                    {isExpanded &&
                      (() => {
                        // Add current price to chart data
                        const chartDataWithCurrent = [...priceHistory]
                        if (chartDataWithCurrent.length > 0) {
                          // Add current price as the latest data point
                          chartDataWithCurrent.push({
                            date: new Date().toISOString(),
                            price: holding.currentPrice,
                          })
                        }

                        // Calculate price change based on time period
                        let priceChange = 0
                        let priceChangePercent = 0
                        let isPositive = true

                        if (priceHistory.length > 0 && priceHistory[0]) {
                          const oldestPrice = priceHistory[0].price
                          const currentPrice = holding.currentPrice
                          const change = currentPrice - oldestPrice
                          const changePercent =
                            oldestPrice > 0 ? (change / oldestPrice) * 100 : 0

                          priceChange = change
                          priceChangePercent = changePercent
                          isPositive = change >= 0
                        }

                        // Calculate Y-axis domain for better zoom (including current price)
                        let yAxisDomain: [number, number] | ['auto', 'auto'] = [
                          'auto',
                          'auto',
                        ]

                        if (chartDataWithCurrent.length > 0) {
                          const prices = chartDataWithCurrent.map(
                            (d) => d.price
                          )
                          const minPrice = Math.min(...prices)
                          const maxPrice = Math.max(...prices)

                          // Add 5% padding above and below for visual breathing room
                          const padding = (maxPrice - minPrice) * 0.05
                          const domainMin = Math.max(0, minPrice - padding)
                          const domainMax = maxPrice + padding

                          yAxisDomain = [domainMin, domainMax]
                        }

                        const currentHolding = holdingData[holding.id]

                        return (
                          <TableRow>
                            <TableCell colSpan={10} className="bg-muted/30 p-6">
                              <div className="space-y-6">
                                <Card>
                                  <CardHeader className="pb-4">
                                    <div className="flex items-start justify-between">
                                      <div>
                                        <CardTitle className="text-xl">
                                          {holding.teamName} (
                                          {holding.teamAbbreviation})
                                        </CardTitle>
                                        <CardDescription className="mt-1">
                                          <span className="text-2xl font-bold text-foreground">
                                            ${holding.currentPrice.toFixed(2)}
                                          </span>
                                          <span
                                            className={`ml-2 text-sm font-medium ${isPositive ? 'text-primary' : 'text-destructive'}`}
                                          >
                                            {isPositive ? '+' : ''}$
                                            {Math.abs(priceChange).toFixed(2)} (
                                            {isPositive ? '+' : ''}
                                            {priceChangePercent.toFixed(2)}%)
                                          </span>
                                        </CardDescription>
                                      </div>
                                      <div className="flex gap-1">
                                        <Button
                                          variant={
                                            period === '7d'
                                              ? 'default'
                                              : 'outline'
                                          }
                                          size="sm"
                                          onClick={() =>
                                            setTimePeriod(holding.id, '7d')
                                          }
                                        >
                                          7D
                                        </Button>
                                        <Button
                                          variant={
                                            period === '30d'
                                              ? 'default'
                                              : 'outline'
                                          }
                                          size="sm"
                                          onClick={() =>
                                            setTimePeriod(holding.id, '30d')
                                          }
                                        >
                                          30D
                                        </Button>
                                        <Button
                                          variant={
                                            period === '90d'
                                              ? 'default'
                                              : 'outline'
                                          }
                                          size="sm"
                                          onClick={() =>
                                            setTimePeriod(holding.id, '90d')
                                          }
                                        >
                                          90D
                                        </Button>
                                      </div>
                                    </div>
                                  </CardHeader>
                                  <CardContent className="px-2 pt-0 sm:px-6">
                                    {isLoadingChart ? (
                                      <div className="flex items-center justify-center h-[250px]">
                                        <p className="text-muted-foreground">
                                          Loading chart data...
                                        </p>
                                      </div>
                                    ) : priceHistory.length === 0 ? (
                                      <div className="flex items-center justify-center h-[250px]">
                                        <p className="text-muted-foreground">
                                          No price history available for this
                                          period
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
                                              id={`fillPrice-${holding.id}`}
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
                                          <CartesianGrid
                                            vertical={false}
                                            strokeDasharray="3 3"
                                          />
                                          <XAxis
                                            dataKey="date"
                                            tickLine={false}
                                            axisLine={false}
                                            tickMargin={8}
                                            minTickGap={32}
                                            tickFormatter={(value) => {
                                              const date = new Date(value)
                                              return date.toLocaleDateString(
                                                'en-US',
                                                {
                                                  month: 'short',
                                                  day: 'numeric',
                                                }
                                              )
                                            }}
                                          />
                                          <YAxis
                                            tickLine={false}
                                            axisLine={false}
                                            tickMargin={8}
                                            tickFormatter={(value) =>
                                              `$${value.toFixed(0)}`
                                            }
                                            domain={yAxisDomain}
                                          />
                                          <ChartTooltip
                                            cursor={false}
                                            content={
                                              <ChartTooltipContent
                                                labelFormatter={(value) => {
                                                  return new Date(
                                                    value
                                                  ).toLocaleDateString(
                                                    'en-US',
                                                    {
                                                      month: 'short',
                                                      day: 'numeric',
                                                      year: 'numeric',
                                                    }
                                                  )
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
                                            fill={`url(#fillPrice-${holding.id})`}
                                            stroke="var(--color-price)"
                                            strokeWidth={2}
                                          />
                                        </AreaChart>
                                      </ChartContainer>
                                    )}
                                  </CardContent>
                                </Card>

                                {/* Lock Notice */}
                                {(() => {
                                  const lockStatus = teamLockStatus[holding.id]
                                  if (!lockStatus?.isLocked) return null

                                  return (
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
                                            {lockStatus.lockReason ||
                                              'Trading is currently locked for this team'}
                                          </p>
                                        </div>
                                      </div>
                                    </div>
                                  )
                                })()}

                                {/* Buy/Sell Buttons - Only show when not in view-only mode */}
                                {!viewOnly && (
                                  <div className="flex gap-4">
                                    <Button
                                      size="lg"
                                      variant="success"
                                      className="flex-1 h-14 text-lg font-semibold"
                                      onClick={() =>
                                        openTradeDialog(holding.id, 'buy')
                                      }
                                      disabled={
                                        teamLockStatus[holding.id]?.isLocked ||
                                        false
                                      }
                                    >
                                      Buy
                                    </Button>
                                    <Button
                                      size="lg"
                                      variant="destructive"
                                      className="flex-1 h-14 text-lg font-semibold"
                                      onClick={() =>
                                        openTradeDialog(holding.id, 'sell')
                                      }
                                      disabled={
                                        teamLockStatus[holding.id]?.isLocked ||
                                        !currentHolding ||
                                        currentHolding.quantity === 0
                                      }
                                    >
                                      Sell
                                    </Button>
                                  </div>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        )
                      })()}
                  </Fragment>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Trade Dialog */}
      {tradeDialogState.holdingId &&
        (() => {
          const holding = holdings.find(
            (h) => h.id === tradeDialogState.holdingId
          )
          if (!holding) return null

          const lockStatus = teamLockStatus[tradeDialogState.holdingId]

          const teamForTrade: TeamWithPricing = {
            id: holding.teamId,
            sport: holding.sport,
            abbreviation: holding.teamAbbreviation,
            fullName: holding.teamName,
            city: '',
            teamName: holding.teamName,
            color: holding.teamColor,
            currentPrice: holding.currentPrice,
            priceChange: 0,
            priceChangePercent: 0,
            championshipProbability: 0,
            lastUpdated: new Date(),
            isLocked: lockStatus?.isLocked || false,
            lockReason: lockStatus?.lockReason,
            lockedUntil: lockStatus?.lockedUntil
              ? new Date(lockStatus.lockedUntil)
              : undefined,
          }

          const currentHolding = holdingData[tradeDialogState.holdingId]

          return (
            <TradeDialog
              mode={tradeDialogState.mode}
              team={teamForTrade}
              currentHolding={currentHolding}
              userBalance={userBalance}
              open={tradeDialogState.open}
              onOpenChange={(open) => {
                if (!open) closeTradeDialog()
              }}
              onSuccess={handleTradeSuccess}
            />
          )
        })()}
    </div>
  )
}

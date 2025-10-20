'use client'

import { Fragment, useState, useEffect } from 'react'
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart'
import type {
  SerializedPortfolioHolding,
  PortfolioSummary,
} from '@/app/portfolio/actions'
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

interface HoldingsTableProps {
  showHeader?: boolean
  className?: string
  holdings: SerializedPortfolioHolding[]
  summary: PortfolioSummary
}

export function HoldingsTable({
  showHeader = true,
  className = '',
  holdings,
  summary,
}: HoldingsTableProps) {
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())
  const [timePeriods, setTimePeriods] = useState<Record<string, string>>({})
  const [chartData, setChartData] = useState<
    Record<string, PriceHistoryPoint[]>
  >({})
  const [loadingCharts, setLoadingCharts] = useState<Set<string>>(new Set())

  // Fetch chart data when row is expanded or time period changes
  useEffect(() => {
    expandedRows.forEach((holdingId) => {
      const period = timePeriods[holdingId] || '7D'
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
        '1D': 1,
        '7D': 7,
        '1M': 30,
        '3M': 90,
        '1Y': 365,
      }
      const days = periodToDays[period] || 7

      // Fetch price history
      getTeamPriceHistory(holding.teamId, days)
        .then((data) => {
          setChartData((prev) => ({ ...prev, [cacheKey]: data }))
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
        setTimePeriods({ ...timePeriods, [id]: '7D' })
      }
    }
    setExpandedRows(newExpanded)
  }

  const setTimePeriod = (id: string, period: string) => {
    setTimePeriods({ ...timePeriods, [id]: period })
  }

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
                <TableCell colSpan={9} className="h-24 text-center">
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
                const isGain = holding.gainLoss >= 0
                const isExpanded = expandedRows.has(holding.id)
                const period = timePeriods[holding.id] || '7D'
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
                          isGain ? 'text-primary' : 'text-destructive'
                        }`}
                      >
                        <div className="flex items-center justify-end gap-1">
                          {isGain ? (
                            <IconTrendingUp className="size-4" />
                          ) : (
                            <IconTrendingDown className="size-4" />
                          )}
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
                    {isExpanded && (
                      <TableRow>
                        <TableCell colSpan={9} className="bg-muted/30 p-4">
                          <div className="space-y-4">
                            <div className="flex items-center justify-between">
                              <h3 className="font-semibold">
                                {holding.teamName} Price Chart
                              </h3>
                              <Tabs
                                value={period}
                                onValueChange={(value) =>
                                  setTimePeriod(holding.id, value)
                                }
                              >
                                <TabsList>
                                  <TabsTrigger value="1D">1D</TabsTrigger>
                                  <TabsTrigger value="7D">7D</TabsTrigger>
                                  <TabsTrigger value="1M">1M</TabsTrigger>
                                  <TabsTrigger value="3M">3M</TabsTrigger>
                                  <TabsTrigger value="1Y">1Y</TabsTrigger>
                                </TabsList>
                              </Tabs>
                            </div>
                            {isLoadingChart ? (
                              <div className="flex items-center justify-center h-[300px]">
                                <p className="text-muted-foreground">
                                  Loading chart data...
                                </p>
                              </div>
                            ) : priceHistory.length === 0 ? (
                              <div className="flex items-center justify-center h-[300px]">
                                <p className="text-muted-foreground">
                                  No price history available for this period
                                </p>
                              </div>
                            ) : (
                              <ChartContainer
                                config={chartConfig}
                                className="h-[300px]"
                              >
                                <AreaChart
                                  data={priceHistory}
                                  margin={{
                                    left: 12,
                                    right: 12,
                                    top: 12,
                                    bottom: 12,
                                  }}
                                >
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
                                    tickFormatter={(value) =>
                                      `$${value.toFixed(0)}`
                                    }
                                  />
                                  <ChartTooltip
                                    cursor={false}
                                    content={
                                      <ChartTooltipContent
                                        labelFormatter={(value) => {
                                          return new Date(
                                            value
                                          ).toLocaleDateString('en-US', {
                                            month: 'short',
                                            day: 'numeric',
                                            year: 'numeric',
                                          })
                                        }}
                                        formatter={(value) =>
                                          `$${Number(value).toFixed(2)}`
                                        }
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
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

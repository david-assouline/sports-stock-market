'use client'

import { Fragment, useState } from 'react'
import {
  IconTrendingUp,
  IconTrendingDown,
  IconChevronRight,
  IconChevronDown,
} from '@tabler/icons-react'
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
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

type Holding = {
  id: number
  team: string
  sport: string
  quantity: number
  currentPrice: number
  avgCost: number
}

const holdings: Holding[] = [
  {
    id: 1,
    team: 'Dallas Cowboys',
    sport: 'NFL',
    quantity: 25,
    currentPrice: 145.32,
    avgCost: 132.5,
  },
  {
    id: 2,
    team: 'Los Angeles Lakers',
    sport: 'NBA',
    quantity: 18,
    currentPrice: 198.45,
    avgCost: 185.2,
  },
  {
    id: 3,
    team: 'Tampa Bay Lightning',
    sport: 'NHL',
    quantity: 42,
    currentPrice: 87.22,
    avgCost: 89.1,
  },
  {
    id: 4,
    team: 'Kansas City Chiefs',
    sport: 'NFL',
    quantity: 30,
    currentPrice: 156.78,
    avgCost: 148.9,
  },
  {
    id: 5,
    team: 'Golden State Warriors',
    sport: 'NBA',
    quantity: 22,
    currentPrice: 172.15,
    avgCost: 179.6,
  },
  {
    id: 6,
    team: 'Boston Bruins',
    sport: 'NHL',
    quantity: 35,
    currentPrice: 92.45,
    avgCost: 88.3,
  },
  {
    id: 7,
    team: 'San Francisco 49ers',
    sport: 'NFL',
    quantity: 20,
    currentPrice: 142.8,
    avgCost: 138.5,
  },
]

const chartConfig = {
  price: {
    label: 'Price',
    color: 'var(--primary)',
  },
} satisfies ChartConfig

// Generate chart data for different time periods
function generateChartData(currentPrice: number, period: string) {
  const dataPoints: { time: string; price: number }[] = []
  let points = 0
  let format = ''

  switch (period) {
    case '1D':
      points = 24
      format = 'hour'
      break
    case '7D':
      points = 7
      format = 'day'
      break
    case '1M':
      points = 30
      format = 'day'
      break
    case '3M':
      points = 90
      format = 'day'
      break
    case '1Y':
      points = 12
      format = 'month'
      break
    default:
      points = 7
      format = 'day'
  }

  for (let i = points; i >= 0; i--) {
    const variance = (Math.random() - 0.5) * 20
    const price = currentPrice + variance - i * 0.5

    let timeLabel = ''
    if (format === 'hour') {
      timeLabel = `${24 - i}:00`
    } else if (format === 'day') {
      timeLabel = `Day ${points - i + 1}`
    } else {
      const months = [
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'May',
        'Jun',
        'Jul',
        'Aug',
        'Sep',
        'Oct',
        'Nov',
        'Dec',
      ]
      timeLabel = months[i % 12]!
    }

    dataPoints.push({
      time: timeLabel,
      price: Math.max(price, currentPrice * 0.8),
    })
  }

  return dataPoints
}

export function HoldingsTable({
  showHeader = true,
  className = '',
}: {
  showHeader?: boolean
  className?: string
}) {
  const [expandedRows, setExpandedRows] = useState<Set<number>>(new Set())
  const [timePeriods, setTimePeriods] = useState<Record<number, string>>({})

  // Calculate total portfolio value
  const totalPortfolioValue = holdings.reduce(
    (sum, holding) => sum + holding.quantity * holding.currentPrice,
    0
  )

  const toggleRow = (id: number) => {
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

  const setTimePeriod = (id: number, period: string) => {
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
            {holdings.map((holding) => {
              const marketValue = holding.quantity * holding.currentPrice
              const bookCost = holding.quantity * holding.avgCost
              const gainLoss = marketValue - bookCost
              const gainLossPercent = ((gainLoss / bookCost) * 100).toFixed(2)
              const portfolioPercent = (
                (marketValue / totalPortfolioValue) *
                100
              ).toFixed(2)
              const isGain = gainLoss >= 0
              const isExpanded = expandedRows.has(holding.id)
              const period = timePeriods[holding.id] || '7D'
              const chartData = generateChartData(holding.currentPrice, period)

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
                      <div>
                        <div className="font-medium">{holding.team}</div>
                        <div className="text-xs text-muted-foreground">
                          {holding.sport}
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
                      ${holding.avgCost.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      ${marketValue.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      ${bookCost.toFixed(2)}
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
                          {isGain ? '+' : ''}${gainLoss.toFixed(2)}
                        </span>
                        <span className="text-xs">({gainLossPercent}%)</span>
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
                              {holding.team} Price Chart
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
                          <ChartContainer
                            config={chartConfig}
                            className="h-[300px]"
                          >
                            <AreaChart
                              data={chartData}
                              margin={{
                                left: 12,
                                right: 12,
                                top: 12,
                                bottom: 12,
                              }}
                            >
                              <CartesianGrid
                                vertical={false}
                                strokeDasharray="3 3"
                              />
                              <XAxis
                                dataKey="time"
                                tickLine={false}
                                axisLine={false}
                                tickMargin={8}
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
                                content={
                                  <ChartTooltipContent
                                    labelFormatter={(label) => label}
                                    formatter={(value) =>
                                      `$${Number(value).toFixed(2)}`
                                    }
                                  />
                                }
                              />
                              <Area
                                dataKey="price"
                                type="monotone"
                                fill="var(--color-price)"
                                fillOpacity={0.2}
                                stroke="var(--color-price)"
                                strokeWidth={2}
                              />
                            </AreaChart>
                          </ChartContainer>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

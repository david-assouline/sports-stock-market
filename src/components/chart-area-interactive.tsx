'use client'

import * as React from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts'

import { useIsMobile } from '@/hooks/use-mobile'
import {
  Card,
  CardAction,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

export interface PortfolioChartData {
  date: string
  value: number
}

type TimeRange = '1d' | '7d' | '30d' | '90d' | '180d'

interface ChartAreaInteractiveProps {
  data?: PortfolioChartData[]
  defaultTimeRange?: TimeRange
}

const chartConfig = {
  value: {
    label: 'Portfolio Value',
    color: 'var(--primary)',
  },
} satisfies ChartConfig

export function ChartAreaInteractive({
  data = [],
  defaultTimeRange = '30d',
}: ChartAreaInteractiveProps) {
  const isMobile = useIsMobile()
  const [timeRange, setTimeRange] = React.useState<TimeRange>(defaultTimeRange)
  const [prevIsMobile, setPrevIsMobile] = React.useState(false)

  // Switch to the 7-day view when the viewport becomes mobile
  if (isMobile !== prevIsMobile) {
    setPrevIsMobile(isMobile)
    if (isMobile) setTimeRange('7d')
  }

  const handleTimeRangeChange = (value: string) => {
    if (
      value === '1d' ||
      value === '7d' ||
      value === '30d' ||
      value === '90d' ||
      value === '180d'
    ) {
      setTimeRange(value)
    }
  }

  // Filter data based on selected time range
  const filteredData = React.useMemo(() => {
    if (data.length === 0) return []

    const now = new Date()
    const daysMap: Record<TimeRange, number> = {
      '1d': 1,
      '7d': 7,
      '30d': 30,
      '90d': 90,
      '180d': 180,
    }
    const daysToShow = daysMap[timeRange]
    const cutoffDate = new Date(now)
    cutoffDate.setDate(cutoffDate.getDate() - daysToShow)

    return data.filter((item) => {
      const itemDate = new Date(item.date)
      return itemDate >= cutoffDate
    })
  }, [data, timeRange])

  // Dynamic chart color: green when current >= period open, red otherwise
  const chartColor = React.useMemo(() => {
    if (filteredData.length < 2) return 'var(--primary)'
    const first = filteredData[0]?.value ?? 0
    const last = filteredData[filteredData.length - 1]?.value ?? 0
    return last >= first ? 'var(--primary)' : 'var(--destructive)'
  }, [filteredData])

  // Period-open baseline value for the dotted reference line
  const baselineValue = filteredData[0]?.value

  // Compute Y-axis domain scaled to actual data range
  const yDomain = React.useMemo<[number, number]>(() => {
    if (filteredData.length === 0) return [0, 0]
    const values = filteredData.map((d) => d.value)
    const min = Math.min(...values)
    const max = Math.max(...values)
    const range = max - min
    const padding = Math.max(range * 0.1, max * 0.001)
    return [Math.max(0, min - padding), max + padding]
  }, [filteredData])

  // Get time range label
  const getTimeRangeLabel = () => {
    switch (timeRange) {
      case '1d':
        return 'Today'
      case '7d':
        return 'Last 7 days'
      case '30d':
        return 'Last 30 days'
      case '90d':
        return 'Last 90 days'
      case '180d':
        return 'Last 6 months'
    }
  }

  // Format currency for display
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)
  }

  return (
    <Card className="@container/card">
      <CardHeader>
        <CardTitle>Portfolio Value</CardTitle>
        <CardDescription>
          <span className="hidden @[540px]/card:block">
            {getTimeRangeLabel()}
          </span>
          <span className="@[540px]/card:hidden">{getTimeRangeLabel()}</span>
        </CardDescription>
        <CardAction>
          <ToggleGroup
            type="single"
            value={timeRange}
            onValueChange={handleTimeRangeChange}
            variant="outline"
            className="hidden *:data-[slot=toggle-group-item]:!px-4 @[767px]/card:flex"
          >
            <ToggleGroupItem value="1d">Today</ToggleGroupItem>
            <ToggleGroupItem value="7d">7D</ToggleGroupItem>
            <ToggleGroupItem value="30d">30D</ToggleGroupItem>
            <ToggleGroupItem value="90d">90D</ToggleGroupItem>
            <ToggleGroupItem value="180d">6M</ToggleGroupItem>
          </ToggleGroup>
          <Select value={timeRange} onValueChange={handleTimeRangeChange}>
            <SelectTrigger
              className="flex w-40 **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate @[767px]/card:hidden"
              size="sm"
              aria-label="Select a value"
            >
              <SelectValue placeholder="Last 30 days" />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectItem value="1d" className="rounded-lg">
                Today
              </SelectItem>
              <SelectItem value="7d" className="rounded-lg">
                Last 7 days
              </SelectItem>
              <SelectItem value="30d" className="rounded-lg">
                Last 30 days
              </SelectItem>
              <SelectItem value="90d" className="rounded-lg">
                Last 90 days
              </SelectItem>
              <SelectItem value="180d" className="rounded-lg">
                Last 6 months
              </SelectItem>
            </SelectContent>
          </Select>
        </CardAction>
      </CardHeader>
      <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
        {filteredData.length === 0 ? (
          <div className="flex h-[250px] items-center justify-center text-muted-foreground">
            No portfolio data available for this time range
          </div>
        ) : (
          <ChartContainer
            config={chartConfig}
            className="aspect-auto h-[250px] w-full"
          >
            <AreaChart data={filteredData}>
              <defs>
                <linearGradient id="fillValue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={chartColor} stopOpacity={0.8} />
                  <stop
                    offset="95%"
                    stopColor={chartColor}
                    stopOpacity={0.05}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} />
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
                domain={yDomain}
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                tickFormatter={(value) =>
                  value >= 1000
                    ? `$${(value / 1000).toFixed(1)}k`
                    : `$${value.toFixed(0)}`
                }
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
              {baselineValue !== undefined && (
                <ReferenceLine
                  y={baselineValue}
                  stroke="var(--muted-foreground)"
                  strokeDasharray="4 4"
                  strokeOpacity={0.4}
                />
              )}
              <Area
                dataKey="value"
                type="monotone"
                fill="url(#fillValue)"
                stroke={chartColor}
                strokeWidth={2}
              />
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}

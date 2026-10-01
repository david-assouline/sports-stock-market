'use client'

import { Cell, Legend, Pie, PieChart } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer, ChartTooltip } from '@/components/ui/chart'
import type { SerializedPortfolioHolding } from '@/app/portfolio/actions'

interface PortfolioCompositionChartProps {
  holdings: SerializedPortfolioHolding[]
}

interface ChartData {
  name: string
  value: number
  percentage: number
  color: string
  ticker: string
}

export function PortfolioCompositionChart({
  holdings,
}: PortfolioCompositionChartProps) {
  // Calculate total market value
  const totalValue = holdings.reduce((sum, h) => sum + h.marketValue, 0)

  // Prepare chart data
  const chartData: ChartData[] = holdings
    .map((holding) => ({
      name: holding.teamName,
      value: holding.marketValue,
      percentage: totalValue > 0 ? (holding.marketValue / totalValue) * 100 : 0,
      color: holding.teamColor || '#000000',
      ticker: holding.teamAbbreviation,
    }))
    .sort((a, b) => b.value - a.value) // Sort by value descending

  // Format currency
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value)
  }

  // Custom label renderer
  // const renderCustomLabel = ({
  //   cx,
  //   cy,
  //   midAngle,
  //   innerRadius,
  //   outerRadius,
  //   percent,
  // }: {
  //   cx: number
  //   cy: number
  //   midAngle: number
  //   innerRadius: number
  //   outerRadius: number
  //   percent: number
  // }) => {
  //   // Only show label if percentage is >= 5%
  //   if (percent < 0.05) return null
  //
  //   const RADIAN = Math.PI / 180
  //   const radius = innerRadius + (outerRadius - innerRadius) * 0.5
  //   const x = cx + radius * Math.cos(-midAngle * RADIAN)
  //   const y = cy + radius * Math.sin(-midAngle * RADIAN)
  //
  //   return (
  //     <text
  //       x={x}
  //       y={y}
  //       fill="white"
  //       textAnchor={x > cx ? 'start' : 'end'}
  //       dominantBaseline="central"
  //       className="text-xs font-semibold"
  //       style={{ textShadow: '0 0 3px rgba(0,0,0,0.8)' }}
  //     >
  //       {`${(percent * 100).toFixed(0)}%`}
  //     </text>
  //   )
  // }

  // Custom legend renderer
  const renderLegend = (props: {
    payload?: ReadonlyArray<{ value?: unknown }>
  }) => {
    if (!props.payload) return null

    return (
      <div className="mt-0 grid grid-cols-2 gap-2 text-sm">
        {chartData.map((entry, index) => (
          <div key={`legend-${index}`} className="flex items-center gap-2">
            <div
              className="h-3 w-3 shrink-0 rounded-sm"
              style={{ backgroundColor: entry.color }}
            />
            <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
              <span className="truncate font-medium">{entry.ticker}</span>
              <span className="shrink-0 text-muted-foreground">
                {entry.percentage.toFixed(1)}%
              </span>
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (holdings.length === 0) {
    return (
      <Card className="@container/card">
        <CardHeader>
          <CardTitle>Composition</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex h-[250px] items-center justify-center text-muted-foreground">
            No holdings yet
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="@container/card">
      <CardHeader>
        <CardTitle>Composition</CardTitle>
      </CardHeader>
      <CardContent className="px-2 sm:px-6">
        <ChartContainer
          config={{}}
          className="mx-auto aspect-square w-full max-h-[450px]"
        >
          <PieChart>
            <ChartTooltip
              content={({ active, payload }) => {
                if (!active || !payload || !payload[0]) return null

                const data = payload[0].payload as ChartData
                return (
                  <div className="rounded-lg border bg-background p-3 shadow-md">
                    <div className="flex items-center gap-2">
                      <div
                        className="h-3 w-3 shrink-0 rounded-sm"
                        style={{ backgroundColor: data.color }}
                      />
                      <div>
                        <div className="font-semibold">{data.name}</div>
                        <div className="text-sm text-muted-foreground">
                          {formatCurrency(data.value)} (
                          {data.percentage.toFixed(1)}%)
                        </div>
                      </div>
                    </div>
                  </div>
                )
              }}
            />
            <Pie
              data={chartData}
              cx="50%"
              cy="35%"
              labelLine={false}
              outerRadius="75%"
              fill="#8884d8"
              dataKey="value"
            >
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
            <Legend content={renderLegend} />
          </PieChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

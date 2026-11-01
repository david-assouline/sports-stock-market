'use client'

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { formatCoinsText } from '@sporty/brand'
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart'
import type { PricePoint } from '../../season-result'

// A champion's season is a climb, so it draws in the gain color.
const chartConfig = {
  price: { label: 'Price', color: 'var(--gain)' },
} satisfies ChartConfig

// Days are calendar dates; read them as UTC so server and browser agree.
const dayLabel = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', {
    ...options,
    timeZone: 'UTC',
  })

export function ChampionChart({ points }: { points: PricePoint[] }) {
  return (
    <ChartContainer
      config={chartConfig}
      className="aspect-auto h-[280px] w-full"
    >
      <AreaChart data={points}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis
          dataKey="day"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={40}
          tickFormatter={(value) => dayLabel(String(value), { month: 'short' })}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          width={64}
          tickFormatter={(value) =>
            formatCoinsText(Number(value), { decimals: 0 })
          }
          domain={[0, 'auto']}
        />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              labelFormatter={(value) =>
                dayLabel(String(value), {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              }
              formatter={(value) =>
                formatCoinsText(Number(value), { decimals: 2 })
              }
              indicator="dot"
            />
          }
        />
        <Area
          dataKey="price"
          type="monotone"
          fill="var(--gain)"
          fillOpacity={0.08}
          stroke="var(--gain)"
          strokeWidth={2}
          isAnimationActive={false}
        />
      </AreaChart>
    </ChartContainer>
  )
}

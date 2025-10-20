import { IconTrendingUp, IconTrendingDown } from '@tabler/icons-react'

import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import type { PortfolioStats } from '@/app/dashboard/actions'

interface SectionCardsProps {
  stats: PortfolioStats
}

export function SectionCards({ stats }: SectionCardsProps) {
  const isPositive = stats.totalGainLoss >= 0
  return (
    <div className="*:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card dark:*:data-[slot=card]:bg-card grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4">
      <Card className="@container/card">
        <CardHeader>
          <CardDescription>Portfolio Value</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            $
            {stats.totalValue.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </CardTitle>
          <CardAction>
            <Badge
              variant="outline"
              className={
                isPositive
                  ? 'border-primary text-primary'
                  : 'border-destructive text-destructive'
              }
            >
              {isPositive ? <IconTrendingUp /> : <IconTrendingDown />}
              {isPositive ? '+' : ''}
              {stats.totalGainLossPercent.toFixed(2)}%
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            {isPositive ? 'All time gain' : 'All time loss'}{' '}
            {isPositive ? (
              <IconTrendingUp className="size-4 text-primary" />
            ) : (
              <IconTrendingDown className="size-4 text-destructive" />
            )}
          </div>
          <div className="text-muted-foreground">
            {isPositive ? '+' : ''}$
            {stats.totalGainLoss.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}{' '}
            since inception
          </div>
        </CardFooter>
      </Card>
      <Card className="@container/card ">
        <CardHeader>
          <CardDescription>Cash Balance</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            $
            {stats.cashBalance.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </CardTitle>
          <CardAction>
            <Badge
              variant="outline"
              className="border-muted-foreground/50 text-muted-foreground"
            >
              Available
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            Buying power
          </div>
          <div className="text-muted-foreground">
            Cash available for trading
          </div>
        </CardFooter>
      </Card>
      <Card className="@container/card ">
        <CardHeader>
          <CardDescription>Holdings Value</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            $
            {stats.holdingsValue.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </CardTitle>
          <CardAction>
            <Badge
              variant="outline"
              className={
                isPositive
                  ? 'border-primary text-primary'
                  : 'border-destructive text-destructive'
              }
            >
              {isPositive ? <IconTrendingUp /> : <IconTrendingDown />}
              {isPositive ? '+' : ''}
              {stats.totalGainLossPercent.toFixed(2)}%
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            Market value of stocks
          </div>
          <div className="text-muted-foreground">
            {stats.holdingsCount > 0
              ? `${stats.holdingsCount} ${stats.holdingsCount === 1 ? 'position' : 'positions'} held`
              : 'No positions held'}
          </div>
        </CardFooter>
      </Card>
      <Card className="@container/card ">
        <CardHeader>
          <CardDescription>Teams Owned</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {stats.holdingsCount}
          </CardTitle>
          <CardAction>
            <Badge
              variant="outline"
              className="border-muted-foreground/50 text-muted-foreground"
            >
              {stats.holdingsCount}{' '}
              {stats.holdingsCount === 1 ? 'team' : 'teams'}
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            {stats.holdingsCount > 0 ? 'Active portfolio' : 'No holdings'}
          </div>
          <div className="text-muted-foreground">
            {stats.holdingsCount > 0
              ? 'Diversified across multiple teams'
              : 'Start investing to build your portfolio'}
          </div>
        </CardFooter>
      </Card>
    </div>
  )
}

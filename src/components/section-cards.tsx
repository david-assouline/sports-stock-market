import { IconTrendingUp } from '@tabler/icons-react'

import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export function SectionCards() {
  return (
    <div className="*:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card dark:*:data-[slot=card]:bg-card grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4">
      <Card className="@container/card">
        <CardHeader>
          <CardDescription>Portfolio Value</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            $52,350.00
          </CardTitle>
          <CardAction>
            <Badge variant="outline" className="border-primary text-primary">
              <IconTrendingUp />
              +18.5%
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            All time gain <IconTrendingUp className="size-4 text-primary" />
          </div>
          <div className="text-muted-foreground">
            Portfolio up since inception
          </div>
        </CardFooter>
      </Card>
      <Card className="@container/card ">
        <CardHeader>
          <CardDescription>24h Change</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            +$1,245.00
          </CardTitle>
          <CardAction>
            <Badge variant="outline" className="border-primary text-primary">
              <IconTrendingUp />
              +2.4%
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            Up 2.4% today <IconTrendingUp className="size-4 text-primary" />
          </div>
          <div className="text-muted-foreground">Strong market performance</div>
        </CardFooter>
      </Card>
      <Card className="@container/card ">
        <CardHeader>
          <CardDescription>Total Trades</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            127
          </CardTitle>
          <CardAction>
            <Badge variant="outline" className="border-primary text-primary">
              <IconTrendingUp />
              +15
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            Active trading this week{' '}
            <IconTrendingUp className="size-4 text-primary" />
          </div>
          <div className="text-muted-foreground">15 trades in past 7 days</div>
        </CardFooter>
      </Card>
      <Card className="@container/card ">
        <CardHeader>
          <CardDescription>Teams Owned</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            12
          </CardTitle>
          <CardAction>
            <Badge variant="outline" className="border-primary text-primary">
              <IconTrendingUp />
              +3
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            Growing portfolio <IconTrendingUp className="size-4 text-primary" />
          </div>
          <div className="text-muted-foreground">Added 3 teams this month</div>
        </CardFooter>
      </Card>
    </div>
  )
}

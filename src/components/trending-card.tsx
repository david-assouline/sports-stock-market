import { IconTrendingUp, IconTrendingDown } from '@tabler/icons-react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'

const trendingTeams = [
  { name: 'Dallas Cowboys', sport: 'NFL', change: 12.5, price: 145.32 },
  { name: 'Los Angeles Lakers', sport: 'NBA', change: 8.7, price: 198.45 },
  { name: 'Tampa Bay Lightning', sport: 'NHL', change: 6.3, price: 87.22 },
  { name: 'Kansas City Chiefs', sport: 'NFL', change: 5.9, price: 156.78 },
  { name: 'Golden State Warriors', sport: 'NBA', change: -4.2, price: 172.15 },
]

export function TrendingCard() {
  return (
    <Card className="@container/card">
      <CardHeader>
        <CardTitle className="text-xl font-semibold">Trending Teams</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {trendingTeams.map((team, index) => (
            <div
              key={team.name}
              className="flex items-center justify-between border-b border-border pb-3 last:border-0 last:pb-0"
            >
              <div className="flex items-center gap-3">
                <div className="flex size-8 items-center justify-center rounded-full bg-muted text-sm font-medium">
                  {index + 1}
                </div>
                <div>
                  <div className="font-medium">{team.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {team.sport}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="font-semibold tabular-nums">
                    ${team.price.toFixed(2)}
                  </div>
                  <div
                    className={`flex items-center gap-1 text-sm tabular-nums ${
                      team.change >= 0 ? 'text-primary' : 'text-destructive'
                    }`}
                  >
                    {team.change >= 0 ? (
                      <IconTrendingUp className="size-4" />
                    ) : (
                      <IconTrendingDown className="size-4" />
                    )}
                    {team.change >= 0 ? '+' : ''}
                    {team.change.toFixed(1)}%
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

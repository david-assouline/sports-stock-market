import Link from 'next/link'
import { IconTrendingUp, IconTrendingDown } from '@tabler/icons-react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import type { TrendingTeam } from '@/app/dashboard/actions'

interface TrendingCardProps {
  teams: TrendingTeam[]
}

export function TrendingCard({ teams }: TrendingCardProps) {
  return (
    <Card className="@container/card">
      <CardHeader>
        <CardTitle className="text-xl font-semibold">Trending Teams</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {teams.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No trending data available yet.
            </div>
          ) : (
            teams.map((team, index) => (
              <Link
                key={team.name}
                href={`/teams/${team.sport.toLowerCase()}/${team.abbreviation.toLowerCase()}`}
                className="flex items-center justify-between border-b border-border pb-3 transition-colors hover:opacity-70 last:border-0 last:pb-0"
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
                      ${team.currentPrice.toFixed(2)}
                    </div>
                    <div
                      className={`flex items-center gap-1 text-sm tabular-nums ${
                        team.priceChangePercent >= 0
                          ? 'text-primary'
                          : 'text-destructive'
                      }`}
                    >
                      {team.priceChangePercent >= 0 ? (
                        <IconTrendingUp className="size-4" />
                      ) : (
                        <IconTrendingDown className="size-4" />
                      )}
                      {team.priceChangePercent >= 0 ? '+' : ''}
                      {team.priceChangePercent.toFixed(1)}%
                    </div>
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  )
}

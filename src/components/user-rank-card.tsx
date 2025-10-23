import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import type { CurrentUserRank } from '@/app/leaderboard/actions'

interface UserRankCardProps {
  userRank: CurrentUserRank
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value)
}

export function UserRankCard({ userRank }: UserRankCardProps) {
  const isPositive = userRank.unrealizedGainLoss >= 0

  return (
    <Card className="border-l-4 border-l-primary">
      <CardHeader>
        <CardTitle className="text-lg">Your Ranking</CardTitle>
        <CardDescription>
          You&apos;re ranked #{userRank.rank} on the global leaderboard
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-sm text-muted-foreground">Portfolio Value</p>
            <p className="text-2xl font-bold">
              {formatCurrency(userRank.portfolioValue)}
            </p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Cash Balance</p>
            <p className="text-2xl font-bold">
              {formatCurrency(userRank.cashBalance)}
            </p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Investment Balance</p>
            <p className="text-2xl font-bold">
              {formatCurrency(userRank.holdingsValue)}
            </p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Unrealized Gains</p>
            <p
              className={`text-2xl font-bold ${isPositive ? 'text-green-600' : 'text-red-600'}`}
            >
              {isPositive ? '+' : ''}
              {formatCurrency(userRank.unrealizedGainLoss)}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

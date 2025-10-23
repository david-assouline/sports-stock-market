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

function formatPercent(value: number): string {
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`
}

export function UserRankCard({ userRank }: UserRankCardProps) {
  const isPositive = userRank.portfolioGainLoss >= 0

  return (
    <Card className="border-l-4 border-l-primary">
      <CardHeader>
        <CardTitle className="text-lg">Your Ranking</CardTitle>
        <CardDescription>
          You&apos;re ranked #{userRank.rank} out of {userRank.totalUsers}{' '}
          traders
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <p className="text-sm text-muted-foreground">Portfolio Value</p>
            <p className="text-2xl font-bold">
              {formatCurrency(userRank.portfolioValue)}
            </p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Total Gain/Loss</p>
            <p
              className={`text-2xl font-bold ${isPositive ? 'text-green-600' : 'text-red-600'}`}
            >
              {isPositive ? '+' : ''}
              {formatCurrency(userRank.portfolioGainLoss)}
            </p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Gain/Loss %</p>
            <p
              className={`text-2xl font-bold ${isPositive ? 'text-green-600' : 'text-red-600'}`}
            >
              {formatPercent(userRank.portfolioGainLossPercent)}
            </p>
          </div>
        </div>
        {userRank.rank > 50 && (
          <p className="mt-4 text-sm text-muted-foreground">
            Keep trading to climb into the top 50!
          </p>
        )}
      </CardContent>
    </Card>
  )
}

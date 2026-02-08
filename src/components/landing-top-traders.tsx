import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { TrendingUp, TrendingDown } from 'lucide-react'

interface Trader {
  rank: number
  username: string
  portfolioValue: number
  gainPercent: number
  avatar: string
}

const mockTraders: Trader[] = [
  {
    rank: 1,
    username: 'mike_d',
    portfolioValue: 17234.8,
    gainPercent: 72.3,
    avatar: 'MD',
  },
  {
    rank: 2,
    username: 'jess92',
    portfolioValue: 15890.5,
    gainPercent: 58.9,
    avatar: 'J9',
  },
  {
    rank: 3,
    username: 'carlos_trades',
    portfolioValue: 14521.3,
    gainPercent: 45.2,
    avatar: 'CT',
  },
  {
    rank: 4,
    username: 'alex_k',
    portfolioValue: 13182.7,
    gainPercent: 31.8,
    avatar: 'AK',
  },
  {
    rank: 5,
    username: 'sam_w',
    portfolioValue: 12456.2,
    gainPercent: 24.6,
    avatar: 'SW',
  },
]

const getAvatarColor = (rank: number) => {
  switch (rank) {
    case 1:
      return 'bg-yellow-500/20 text-yellow-500 border-yellow-500/50'
    case 2:
      return 'bg-slate-400/20 text-slate-400 border-slate-400/50'
    case 3:
      return 'bg-orange-600/20 text-orange-600 border-orange-600/50'
    default:
      return 'bg-primary/20 text-primary border-primary/50'
  }
}

export function LandingTopTraders() {
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value)
  }

  return (
    <Card className="h-full flex flex-col w-full min-w-0">
      <CardHeader className="border-b bg-muted/30">
        <CardTitle className="text-lg flex items-center gap-2">
          <div className="h-8 w-1 bg-primary rounded-full" />
          Top Traders
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 space-y-3">
        {mockTraders.map((trader, index) => (
          <div
            key={trader.rank}
            className="flex items-center gap-2 sm:gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50 animate-in fade-in slide-in-from-left-2 min-w-0"
            style={{
              animationDelay: `${index * 100}ms`,
              animationDuration: '500ms',
              animationFillMode: 'backwards',
            }}
          >
            {/* Rank Badge */}
            <div className="flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm sm:text-base font-bold">
              #{trader.rank}
            </div>

            {/* Avatar - hide on very small screens */}
            <div
              className={`hidden xs:flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full border-2 text-xs sm:text-sm font-semibold ${getAvatarColor(trader.rank)}`}
            >
              {trader.avatar}
            </div>

            {/* Trader Info */}
            <div className="flex-1 space-y-1 min-w-0">
              <p className="font-semibold text-sm sm:text-base truncate">
                {trader.username}
              </p>
              <p className="text-xs sm:text-sm text-muted-foreground">
                {formatCurrency(trader.portfolioValue)}
              </p>
            </div>

            {/* Gain % */}
            <Badge
              className={`text-xs sm:text-sm shrink-0 ${
                trader.gainPercent > 0
                  ? 'bg-green-500/15 text-green-600 border-green-500/30 dark:text-green-400'
                  : 'bg-red-500/15 text-red-600 border-red-500/30 dark:text-red-400'
              }`}
            >
              {trader.gainPercent > 0 ? (
                <TrendingUp className="h-3 w-3 sm:h-4 sm:w-4" />
              ) : (
                <TrendingDown className="h-3 w-3 sm:h-4 sm:w-4" />
              )}
              +{trader.gainPercent.toFixed(1)}%
            </Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

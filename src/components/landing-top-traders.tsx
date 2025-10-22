import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Trophy, TrendingUp, TrendingDown } from 'lucide-react'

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
    username: 'ChampionPicker',
    portfolioValue: 24832.5,
    gainPercent: 148.3,
    avatar: 'CP',
  },
  {
    rank: 2,
    username: 'GridironGuru',
    portfolioValue: 21541.2,
    gainPercent: 115.4,
    avatar: 'GG',
  },
  {
    rank: 3,
    username: 'TradeMaster99',
    portfolioValue: 19109.8,
    gainPercent: 91.1,
    avatar: 'TM',
  },
  {
    rank: 4,
    username: 'WinStreak',
    portfolioValue: 17265.4,
    gainPercent: 72.7,
    avatar: 'WS',
  },
  {
    rank: 5,
    username: 'DividendKing',
    portfolioValue: 15932.1,
    gainPercent: 59.3,
    avatar: 'DK',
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
    <Card className="h-full flex flex-col">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Trophy className="h-6 w-6 text-yellow-500" />
          <CardTitle>Top Traders</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="flex-1 space-y-3">
        {mockTraders.map((trader, index) => (
          <div
            key={trader.rank}
            className="flex items-center gap-4 rounded-lg border p-4 transition-colors hover:bg-muted/50 animate-in fade-in slide-in-from-left-2"
            style={{
              animationDelay: `${index * 100}ms`,
              animationDuration: '500ms',
              animationFillMode: 'backwards',
            }}
          >
            {/* Rank Badge */}
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted font-bold">
              #{trader.rank}
            </div>

            {/* Avatar */}
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 font-semibold ${getAvatarColor(trader.rank)}`}
            >
              {trader.avatar}
            </div>

            {/* Trader Info */}
            <div className="flex-1 space-y-1">
              <p className="font-semibold">{trader.username}</p>
              <p className="text-sm text-muted-foreground">
                {formatCurrency(trader.portfolioValue)}
              </p>
            </div>

            {/* Gain % */}
            <div
              className={`flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold ${
                trader.gainPercent > 0
                  ? 'bg-green-500/10 text-green-500'
                  : 'bg-red-500/10 text-red-500'
              }`}
            >
              {trader.gainPercent > 0 ? (
                <TrendingUp className="h-4 w-4" />
              ) : (
                <TrendingDown className="h-4 w-4" />
              )}
              <span>+{trader.gainPercent.toFixed(1)}%</span>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

'use client'

import * as React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { TeamAvatar } from '@/components/team-avatar'

interface Trade {
  id: string
  username: string
  action: 'bought' | 'sold'
  quantity: number
  team: string
  teamTicker: string
  teamColor: string
  price: number
  timestamp: string
}

const allTrades: Trade[] = [
  {
    id: '1',
    username: 'sarah_m',
    action: 'bought',
    quantity: 12,
    team: 'Bills',
    teamTicker: 'BUF',
    teamColor: '#00338D',
    price: 86.5,
    timestamp: '2m',
  },
  {
    id: '2',
    username: 'trader_joe',
    action: 'sold',
    quantity: 8,
    team: 'Eagles',
    teamTicker: 'PHI',
    teamColor: '#004C54',
    price: 92.3,
    timestamp: '5m',
  },
  {
    id: '3',
    username: 'dannyb',
    action: 'bought',
    quantity: 25,
    team: 'Chiefs',
    teamTicker: 'KC',
    teamColor: '#E31837',
    price: 108.0,
    timestamp: '8m',
  },
  {
    id: '4',
    username: 'kim_l',
    action: 'bought',
    quantity: 15,
    team: '49ers',
    teamTicker: 'SF',
    teamColor: '#AA0000',
    price: 88.7,
    timestamp: '11m',
  },
  {
    id: '5',
    username: 'mark2024',
    action: 'sold',
    quantity: 7,
    team: 'Ravens',
    teamTicker: 'BAL',
    teamColor: '#241773',
    price: 81.2,
    timestamp: '14m',
  },
  {
    id: '6',
    username: 'lisa_w',
    action: 'bought',
    quantity: 18,
    team: 'Lions',
    teamTicker: 'DET',
    teamColor: '#0076B6',
    price: 79.4,
    timestamp: '17m',
  },
  {
    id: '7',
    username: 'jrodriguez',
    action: 'bought',
    quantity: 22,
    team: 'Packers',
    teamTicker: 'GB',
    teamColor: '#203731',
    price: 75.8,
    timestamp: '21m',
  },
  {
    id: '8',
    username: 'brian_k',
    action: 'sold',
    quantity: 10,
    team: 'Cowboys',
    teamTicker: 'DAL',
    teamColor: '#041E42',
    price: 83.1,
    timestamp: '24m',
  },
  {
    id: '9',
    username: 'amy_trades',
    action: 'bought',
    quantity: 30,
    team: 'Bengals',
    teamTicker: 'CIN',
    teamColor: '#FB4F14',
    price: 74.2,
    timestamp: '27m',
  },
  {
    id: '10',
    username: 'chris305',
    action: 'sold',
    quantity: 14,
    team: 'Dolphins',
    teamTicker: 'MIA',
    teamColor: '#008E97',
    price: 77.9,
    timestamp: '31m',
  },
  {
    id: '11',
    username: 'tyler_r',
    action: 'bought',
    quantity: 9,
    team: 'Vikings',
    teamTicker: 'MIN',
    teamColor: '#4F2683',
    price: 72.1,
    timestamp: '34m',
  },
  {
    id: '12',
    username: 'jen_smith',
    action: 'bought',
    quantity: 20,
    team: 'Rams',
    teamTicker: 'LAR',
    teamColor: '#003594',
    price: 80.5,
    timestamp: '37m',
  },
]

// Shuffle array using Fisher-Yates algorithm
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = shuffled[i]
    if (temp && shuffled[j]) {
      shuffled[i] = shuffled[j]!
      shuffled[j] = temp
    }
  }
  return shuffled
}

export function LandingRecentTrades() {
  // Randomize trades on client side to show different data each refresh
  const [displayTrades, setDisplayTrades] = React.useState<Trade[]>([])

  React.useEffect(() => {
    const shuffled = shuffleArray(allTrades)
    setDisplayTrades(shuffled.slice(0, 4))
  }, [])

  if (displayTrades.length === 0) {
    return (
      <Card className="h-full">
        <CardHeader>
          <CardTitle>Recent Trades</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-[300px]">
            <p className="text-muted-foreground text-sm">Loading trades...</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="h-full w-full min-w-0 overflow-hidden">
      <CardHeader className="border-b bg-muted/30">
        <CardTitle className="text-lg flex items-center gap-2">
          <div className="h-8 w-1 bg-primary rounded-full" />
          Recent Trades
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="divide-y divide-border">
          {displayTrades.map((trade, index) => {
            const totalValue = (trade.quantity * trade.price).toFixed(2)
            return (
              <div
                key={trade.id}
                className="p-4 transition-all hover:bg-muted/50 hover:shadow-sm animate-in fade-in slide-in-from-bottom-2 min-w-0"
                style={{
                  animationDelay: `${index * 50}ms`,
                  animationDuration: '500ms',
                  animationFillMode: 'backwards',
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {/* Team Avatar */}
                  <div className="shrink-0">
                    <TeamAvatar
                      ticker={trade.teamTicker}
                      color={trade.teamColor}
                      size="sm"
                    />
                  </div>

                  {/* Trade Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-semibold text-sm truncate">
                            {trade.team}
                          </span>
                          <span className="text-xs text-muted-foreground font-mono">
                            {trade.teamTicker}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          by {trade.username} • {trade.timestamp}
                        </p>
                      </div>

                      {/* Buy/Sell Badge */}
                      <div
                        className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold ${
                          trade.action === 'bought'
                            ? 'bg-green-500/10 text-green-600 dark:text-green-500'
                            : 'bg-red-500/10 text-red-600 dark:text-red-500'
                        }`}
                      >
                        {trade.action === 'bought' ? (
                          <span className="flex items-center gap-1">
                            <ArrowUpRight className="h-3 w-3" />
                            BUY
                          </span>
                        ) : (
                          <span className="flex items-center gap-1">
                            <ArrowDownRight className="h-3 w-3" />
                            SELL
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Price & Quantity Info */}
                    <div className="mt-2 flex items-center gap-4 text-xs">
                      <div className="flex items-baseline gap-1">
                        <span className="text-muted-foreground">Qty:</span>
                        <span className="font-semibold">{trade.quantity}</span>
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-muted-foreground">@</span>
                        <span className="font-mono font-semibold">
                          ${trade.price.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-1 ml-auto">
                        <span className="text-muted-foreground">Total:</span>
                        <span className="font-mono font-bold text-sm">
                          ${totalValue}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}

'use client'

import * as React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { TeamAvatar } from '@/components/team-avatar'
import { SPORT_CONFIGS } from '@/lib/config/sports'
import type { Sport } from '@/lib/supabase/types'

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
  sport: Sport
}

const allTrades: Trade[] = [
  // NHL trades
  {
    id: 'nhl-1',
    username: 'sarah_m',
    action: 'bought',
    quantity: 12,
    team: 'Oilers',
    teamTicker: 'EDM',
    teamColor: '#041E42',
    price: 86.5,
    timestamp: '2m',
    sport: 'NHL',
  },
  {
    id: 'nhl-2',
    username: 'trader_joe',
    action: 'sold',
    quantity: 8,
    team: 'Panthers',
    teamTicker: 'FLA',
    teamColor: '#C8102E',
    price: 92.3,
    timestamp: '5m',
    sport: 'NHL',
  },
  {
    id: 'nhl-3',
    username: 'dannyb',
    action: 'bought',
    quantity: 25,
    team: 'Avalanche',
    teamTicker: 'COL',
    teamColor: '#6F263D',
    price: 78.0,
    timestamp: '8m',
    sport: 'NHL',
  },
  {
    id: 'nhl-4',
    username: 'kim_l',
    action: 'bought',
    quantity: 15,
    team: 'Maple Leafs',
    teamTicker: 'TOR',
    teamColor: '#00205B',
    price: 88.7,
    timestamp: '11m',
    sport: 'NHL',
  },
  {
    id: 'nhl-5',
    username: 'mark2024',
    action: 'sold',
    quantity: 7,
    team: 'Rangers',
    teamTicker: 'NYR',
    teamColor: '#0038A8',
    price: 81.2,
    timestamp: '14m',
    sport: 'NHL',
  },
  {
    id: 'nhl-6',
    username: 'lisa_w',
    action: 'bought',
    quantity: 18,
    team: 'Stars',
    teamTicker: 'DAL',
    teamColor: '#006847',
    price: 79.4,
    timestamp: '17m',
    sport: 'NHL',
  },
  // NBA trades
  {
    id: 'nba-1',
    username: 'jrodriguez',
    action: 'bought',
    quantity: 22,
    team: 'Thunder',
    teamTicker: 'OKC',
    teamColor: '#007AC1',
    price: 95.8,
    timestamp: '3m',
    sport: 'NBA',
  },
  {
    id: 'nba-2',
    username: 'brian_k',
    action: 'sold',
    quantity: 10,
    team: 'Celtics',
    teamTicker: 'BOS',
    teamColor: '#007A33',
    price: 83.1,
    timestamp: '7m',
    sport: 'NBA',
  },
  {
    id: 'nba-3',
    username: 'amy_trades',
    action: 'bought',
    quantity: 30,
    team: 'Cavaliers',
    teamTicker: 'CLE',
    teamColor: '#860038',
    price: 74.2,
    timestamp: '12m',
    sport: 'NBA',
  },
  {
    id: 'nba-4',
    username: 'chris305',
    action: 'sold',
    quantity: 14,
    team: 'Knicks',
    teamTicker: 'NYK',
    teamColor: '#006BB6',
    price: 77.9,
    timestamp: '16m',
    sport: 'NBA',
  },
  {
    id: 'nba-5',
    username: 'tyler_r',
    action: 'bought',
    quantity: 9,
    team: 'Nuggets',
    teamTicker: 'DEN',
    teamColor: '#0E2240',
    price: 72.1,
    timestamp: '20m',
    sport: 'NBA',
  },
  {
    id: 'nba-6',
    username: 'jen_smith',
    action: 'bought',
    quantity: 20,
    team: 'Lakers',
    teamTicker: 'LAL',
    teamColor: '#552583',
    price: 80.5,
    timestamp: '25m',
    sport: 'NBA',
  },
  // NFL trades
  {
    id: 'nfl-1',
    username: 'pat_fan',
    action: 'bought',
    quantity: 16,
    team: 'Bills',
    teamTicker: 'BUF',
    teamColor: '#00338D',
    price: 86.5,
    timestamp: '4m',
    sport: 'NFL',
  },
  {
    id: 'nfl-2',
    username: 'mike_g',
    action: 'sold',
    quantity: 11,
    team: 'Eagles',
    teamTicker: 'PHI',
    teamColor: '#004C54',
    price: 92.3,
    timestamp: '9m',
    sport: 'NFL',
  },
  {
    id: 'nfl-3',
    username: 'alexr',
    action: 'bought',
    quantity: 19,
    team: 'Chiefs',
    teamTicker: 'KC',
    teamColor: '#E31837',
    price: 108.0,
    timestamp: '15m',
    sport: 'NFL',
  },
  {
    id: 'nfl-4',
    username: 'dana_w',
    action: 'bought',
    quantity: 13,
    team: '49ers',
    teamTicker: 'SF',
    teamColor: '#AA0000',
    price: 88.7,
    timestamp: '22m',
    sport: 'NFL',
  },
]

// Get active sports from config
const activeSports = new Set(
  Object.values(SPORT_CONFIGS)
    .filter((c) => c.isActive)
    .map((c) => c.sport)
)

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

// Randomized once per page load, on the client only, so the server render
// (empty) and hydration agree and each refresh shows different trades
let clientTrades: Trade[] | null = null
const noTrades: Trade[] = []

function getClientTrades(): Trade[] {
  clientTrades ??= shuffleArray(
    allTrades.filter((t) => activeSports.has(t.sport))
  ).slice(0, 4)
  return clientTrades
}

const subscribeNoop = () => () => {}

export function LandingRecentTrades() {
  const displayTrades = React.useSyncExternalStore(
    subscribeNoop,
    getClientTrades,
    () => noTrades
  )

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
                          <Badge
                            variant="outline"
                            className="text-[10px] px-1.5 py-0 font-mono"
                          >
                            {trade.teamTicker}
                          </Badge>
                          <Badge
                            variant="secondary"
                            className="text-[10px] px-1.5 py-0"
                          >
                            {trade.sport}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          by {trade.username} • {trade.timestamp}
                        </p>
                      </div>

                      {/* Buy/Sell Badge */}
                      <Badge
                        className={
                          trade.action === 'bought'
                            ? 'bg-green-500/15 text-green-600 border-green-500/30 dark:text-green-400'
                            : 'bg-red-500/15 text-red-600 border-red-500/30 dark:text-red-400'
                        }
                      >
                        {trade.action === 'bought' ? (
                          <ArrowUpRight className="h-3 w-3" />
                        ) : (
                          <ArrowDownRight className="h-3 w-3" />
                        )}
                        {trade.action === 'bought' ? 'BUY' : 'SELL'}
                      </Badge>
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

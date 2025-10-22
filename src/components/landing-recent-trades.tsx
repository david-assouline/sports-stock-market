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
    username: 'BuffaloFan22',
    action: 'bought',
    quantity: 50,
    team: 'Bills',
    teamTicker: 'BUF',
    teamColor: '#00338D',
    price: 86.5,
    timestamp: '2 minutes ago',
  },
  {
    id: '2',
    username: 'EagleTrader',
    action: 'sold',
    quantity: 25,
    team: 'Eagles',
    teamTicker: 'PHI',
    teamColor: '#004C54',
    price: 92.3,
    timestamp: '5 minutes ago',
  },
  {
    id: '3',
    username: 'ChiefsKingdom',
    action: 'bought',
    quantity: 100,
    team: 'Chiefs',
    teamTicker: 'KC',
    teamColor: '#E31837',
    price: 108.0,
    timestamp: '8 minutes ago',
  },
  {
    id: '4',
    username: 'GoldRush49',
    action: 'bought',
    quantity: 75,
    team: '49ers',
    teamTicker: 'SF',
    teamColor: '#AA0000',
    price: 88.7,
    timestamp: '12 minutes ago',
  },
  {
    id: '5',
    username: 'RavensFlock',
    action: 'sold',
    quantity: 30,
    team: 'Ravens',
    teamTicker: 'BAL',
    teamColor: '#241773',
    price: 81.2,
    timestamp: '15 minutes ago',
  },
  {
    id: '6',
    username: 'DetroitPride',
    action: 'bought',
    quantity: 40,
    team: 'Lions',
    teamTicker: 'DET',
    teamColor: '#0076B6',
    price: 79.4,
    timestamp: '18 minutes ago',
  },
  {
    id: '7',
    username: 'PackerBacker',
    action: 'bought',
    quantity: 60,
    team: 'Packers',
    teamTicker: 'GB',
    teamColor: '#203731',
    price: 75.8,
    timestamp: '22 minutes ago',
  },
  {
    id: '8',
    username: 'CowboysNation',
    action: 'sold',
    quantity: 45,
    team: 'Cowboys',
    teamTicker: 'DAL',
    teamColor: '#041E42',
    price: 83.1,
    timestamp: '25 minutes ago',
  },
  {
    id: '9',
    username: 'WhoDey88',
    action: 'bought',
    quantity: 85,
    team: 'Bengals',
    teamTicker: 'CIN',
    teamColor: '#FB4F14',
    price: 74.2,
    timestamp: '28 minutes ago',
  },
  {
    id: '10',
    username: 'FinsUp305',
    action: 'sold',
    quantity: 55,
    team: 'Dolphins',
    teamTicker: 'MIA',
    teamColor: '#008E97',
    price: 77.9,
    timestamp: '32 minutes ago',
  },
  {
    id: '11',
    username: 'SkolVikings',
    action: 'bought',
    quantity: 35,
    team: 'Vikings',
    teamTicker: 'MIN',
    teamColor: '#4F2683',
    price: 72.1,
    timestamp: '35 minutes ago',
  },
  {
    id: '12',
    username: 'RamsHouse',
    action: 'bought',
    quantity: 90,
    team: 'Rams',
    teamTicker: 'LAR',
    teamColor: '#003594',
    price: 80.5,
    timestamp: '38 minutes ago',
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
    setDisplayTrades(shuffled.slice(0, 6))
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
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Recent Trades</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {displayTrades.map((trade, index) => (
          <div
            key={trade.id}
            className="flex items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50 animate-in fade-in slide-in-from-bottom-2"
            style={{
              animationDelay: `${index * 50}ms`,
              animationDuration: '500ms',
              animationFillMode: 'backwards',
            }}
          >
            <TeamAvatar
              ticker={trade.teamTicker}
              color={trade.teamColor}
              size="md"
            />
            <div
              className={`mt-0.5 rounded-full p-1.5 ${
                trade.action === 'bought'
                  ? 'bg-green-500/10 text-green-500'
                  : 'bg-red-500/10 text-red-500'
              }`}
            >
              {trade.action === 'bought' ? (
                <ArrowUpRight className="h-4 w-4" />
              ) : (
                <ArrowDownRight className="h-4 w-4" />
              )}
            </div>
            <div className="flex-1 space-y-1">
              <p className="text-sm">
                <span className="font-medium">{trade.username}</span>{' '}
                <span className="text-muted-foreground">
                  {trade.action} {trade.quantity} shares of{' '}
                </span>
                <span className="font-medium">{trade.team}</span>
              </p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

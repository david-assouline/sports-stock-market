'use client'

import * as React from 'react'
import { Coins } from '@/components/coin'
import { Badge } from '@/components/ui/badge'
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
    price: 18.4,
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
    price: 22.1,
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
    price: 14.75,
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
    price: 9.6,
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
    price: 7.2,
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
    price: 11.3,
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
    price: 27.9,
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
    price: 12.4,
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
    price: 16.8,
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
    price: 10.5,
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
    price: 8.95,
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
    price: 6.4,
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
    price: 15.2,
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
    price: 19.6,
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
    price: 24.3,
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
    price: 12.1,
    timestamp: '22m',
    sport: 'NFL',
  },
  // MLB trades
  {
    id: 'mlb-1',
    username: 'rafa_23',
    action: 'bought',
    quantity: 14,
    team: 'Dodgers',
    teamTicker: 'LAD',
    teamColor: '#005A9C',
    price: 21.7,
    timestamp: '6m',
    sport: 'MLB',
  },
  {
    id: 'mlb-2',
    username: 'katie_o',
    action: 'sold',
    quantity: 9,
    team: 'Yankees',
    teamTicker: 'NYY',
    teamColor: '#003087',
    price: 13.9,
    timestamp: '13m',
    sport: 'MLB',
  },
  {
    id: 'mlb-3',
    username: 'deshawn_p',
    action: 'bought',
    quantity: 20,
    team: 'Phillies',
    teamTicker: 'PHI',
    teamColor: '#E81828',
    price: 11.25,
    timestamp: '19m',
    sport: 'MLB',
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

  return (
    <div className="flex h-full w-full min-w-0 flex-col overflow-hidden rounded-xl bg-surface text-left">
      <div className="px-6 pt-6 pb-2">
        <h2 className="text-lg font-bold tracking-[-0.02em]">Recent trades</h2>
        <p className="font-mono text-xs uppercase tracking-[0.12em] text-text-3">
          Sample activity
        </p>
      </div>
      {displayTrades.length === 0 ? (
        <div className="flex h-[300px] items-center justify-center">
          <p className="text-sm text-text-3">Loading trades…</p>
        </div>
      ) : (
        <ul className="divide-y divide-border px-6 pb-2">
          {displayTrades.map((trade) => (
            <li key={trade.id} className="flex min-w-0 items-center gap-3 py-4">
              <TeamAvatar
                ticker={trade.teamTicker}
                color={trade.teamColor}
                size="md"
              />
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-sm font-semibold">
                    {trade.team}
                  </span>
                  <Badge variant="mono" className="bg-background">
                    {trade.sport}
                  </Badge>
                </div>
                <p className="truncate text-xs text-text-3">
                  {trade.username} · {trade.timestamp} ago
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <div className="flex items-center gap-2">
                  <Badge
                    variant="outline"
                    className="border-border font-mono text-[11px] tracking-wide text-text-2"
                  >
                    {trade.action === 'bought' ? 'BUY' : 'SELL'}
                  </Badge>
                  <Coins
                    value={trade.quantity * trade.price}
                    decimals={2}
                    className="text-sm font-bold"
                  />
                </div>
                <p className="flex items-baseline gap-1 text-xs text-text-3">
                  {trade.quantity} @ <Coins value={trade.price} decimals={2} />
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

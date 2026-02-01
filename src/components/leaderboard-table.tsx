'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Card } from '@/components/ui/card'
import type { LeaderboardEntry } from '@/app/leaderboard/actions'

interface LeaderboardTableProps {
  leaderboard: LeaderboardEntry[]
}

function getMedalIcon(rank: number): string | null {
  switch (rank) {
    case 1:
      return '🥇'
    case 2:
      return '🥈'
    case 3:
      return '🥉'
    default:
      return null
  }
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value)
}

export function LeaderboardTable({ leaderboard }: LeaderboardTableProps) {
  const router = useRouter()
  const [userId, setUserId] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUserId(user?.id ?? null)
    })
  }, [])

  if (leaderboard.length === 0) {
    return (
      <Card className="px-4 py-12 lg:px-6">
        <div className="text-center text-muted-foreground">
          <p className="mb-2 text-lg font-medium">No rankings yet</p>
          <p className="text-sm">
            Rankings are calculated daily. Check back after the next snapshot
            update.
          </p>
        </div>
      </Card>
    )
  }

  return (
    <Card className="overflow-hidden pt-0">
      <Table>
        <TableHeader className="bg-muted">
          <TableRow>
            <TableHead className="w-16">Rank</TableHead>
            <TableHead>Username</TableHead>
            <TableHead className="text-right">Portfolio Value</TableHead>
            <TableHead className="text-right">Cash</TableHead>
            <TableHead className="text-right">Investments</TableHead>
            <TableHead className="text-right">Unrealized Gains</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {leaderboard.map((entry) => {
            const isCurrentUser = userId === entry.odbyId
            const medal = getMedalIcon(entry.rank)
            const isPositive = entry.unrealizedGainLoss >= 0

            return (
              <TableRow
                key={entry.odbyId}
                onClick={() => {
                  if (entry.username) {
                    router.push(`/portfolio/${entry.username}`)
                  }
                }}
                className={`cursor-pointer transition-colors hover:bg-muted/50 ${
                  isCurrentUser ? 'bg-muted/30 border-l-4 border-l-primary' : ''
                }`}
              >
                <TableCell className="font-medium tabular-nums">
                  <span className="flex items-center gap-1">
                    {medal && <span className="text-lg">{medal}</span>}
                    <span>{entry.rank}</span>
                  </span>
                </TableCell>
                <TableCell className="font-medium">
                  {entry.username || `Trader #${entry.rank}`}
                  {isCurrentUser && (
                    <span className="ml-2 text-xs text-muted-foreground">
                      (You)
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-right font-medium tabular-nums">
                  {formatCurrency(entry.portfolioValue)}
                </TableCell>
                <TableCell className="text-right font-medium tabular-nums">
                  {formatCurrency(entry.cashBalance)}
                </TableCell>
                <TableCell className="text-right font-medium tabular-nums">
                  {formatCurrency(entry.holdingsValue)}
                </TableCell>
                <TableCell
                  className={`text-right tabular-nums ${isPositive ? 'text-green-600' : 'text-red-600'}`}
                >
                  {isPositive ? '+' : ''}
                  {formatCurrency(entry.unrealizedGainLoss)}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </Card>
  )
}

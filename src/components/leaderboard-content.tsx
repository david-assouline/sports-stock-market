'use client'

import { useState, useTransition } from 'react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { LeaderboardTable } from '@/components/leaderboard-table'
import { UserRankCard } from '@/components/user-rank-card'
import {
  getLeaderboard,
  type LeaderboardEntry,
  type CurrentUserRank,
  type TimePeriod,
} from '@/app/leaderboard/actions'

interface LeaderboardContentProps {
  initialLeaderboard: LeaderboardEntry[]
  currentUserRank: CurrentUserRank | null
}

export function LeaderboardContent({
  initialLeaderboard,
  currentUserRank,
}: LeaderboardContentProps) {
  const [period, setPeriod] = useState<TimePeriod>('all-time')
  const [leaderboard, setLeaderboard] =
    useState<LeaderboardEntry[]>(initialLeaderboard)
  const [isPending, startTransition] = useTransition()

  const handlePeriodChange = (value: string) => {
    const newPeriod = value as TimePeriod
    setPeriod(newPeriod)

    startTransition(async () => {
      const data = await getLeaderboard(50, newPeriod)
      setLeaderboard(data)
    })
  }

  // Check if current user is in the top 50 for all-time only
  const isUserInTop50 =
    period === 'all-time' && currentUserRank
      ? leaderboard.some((entry) => entry.rank === currentUserRank.rank)
      : false

  const showUserRankCard =
    period === 'all-time' && currentUserRank && !isUserInTop50

  return (
    <>
      <Tabs value={period} onValueChange={handlePeriodChange}>
        <TabsList>
          <TabsTrigger value="all-time">All Time</TabsTrigger>
          <TabsTrigger value="month">This Month</TabsTrigger>
          <TabsTrigger value="week">This Week</TabsTrigger>
        </TabsList>

        <TabsContent value={period} className="mt-6">
          {showUserRankCard && (
            <div className="mb-6">
              <UserRankCard userRank={currentUserRank} />
            </div>
          )}

          <LeaderboardTable leaderboard={leaderboard} />

          {/* Show loading overlay when fetching */}
          {isPending && (
            <div className="mt-4 text-center text-sm text-muted-foreground">
              Loading...
            </div>
          )}

          {/* Show last update time if available */}
          {leaderboard.length > 0 && leaderboard[0]?.snapshotAt && (
            <div className="mt-4">
              <p className="text-sm text-muted-foreground text-center">
                Updates daily at 1 AM, ET
              </p>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </>
  )
}

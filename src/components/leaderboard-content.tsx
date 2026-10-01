'use client'

import { useState, useTransition, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Search, X } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { LeaderboardTable } from '@/components/leaderboard-table'
import { UserRankCard } from '@/components/user-rank-card'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import {
  getLeaderboard,
  searchUsersByUsername,
  type LeaderboardEntry,
  type CurrentUserRank,
  type TimePeriod,
  type UserSearchResult,
} from '@/app/leaderboard/actions'

interface LeaderboardContentProps {
  initialLeaderboard: LeaderboardEntry[]
  currentUserRank: CurrentUserRank | null
}

export function LeaderboardContent({
  initialLeaderboard,
  currentUserRank,
}: LeaderboardContentProps) {
  const router = useRouter()
  const [period, setPeriod] = useState<TimePeriod>('all-time')
  const [leaderboard, setLeaderboard] =
    useState<LeaderboardEntry[]>(initialLeaderboard)
  const [isPending, startTransition] = useTransition()

  // Search state
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<UserSearchResult[]>([])
  const [isSearching, startSearchTransition] = useTransition()
  const [showDropdown, setShowDropdown] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)

  const handlePeriodChange = (value: string) => {
    const newPeriod = value as TimePeriod
    setPeriod(newPeriod)

    startTransition(async () => {
      const data = await getLeaderboard(50, newPeriod)
      setLeaderboard(data)
    })
  }

  // Search users when query changes (debounced)
  useEffect(() => {
    if (searchQuery.length < 3) return
    const timeoutId = setTimeout(() => {
      startSearchTransition(async () => {
        const results = await searchUsersByUsername(searchQuery)
        setSearchResults(results)
        setShowDropdown(true)
      })
    }, 300) // 300ms debounce

    return () => clearTimeout(timeoutId)
  }, [searchQuery])

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchRef.current &&
        !searchRef.current.contains(event.target as Node)
      ) {
        setShowDropdown(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setSearchQuery(value)
    if (value.length < 3) {
      setSearchResults([])
      setShowDropdown(false)
    }
  }

  const handleClearSearch = () => {
    setSearchQuery('')
    setSearchResults([])
    setShowDropdown(false)
  }

  const handleUserClick = (username: string) => {
    router.push(`/portfolio/${username}`)
    setShowDropdown(false)
    setSearchQuery('')
    setSearchResults([])
  }

  const formatCurrency = (value: number): string => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value)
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
      {/* Search Input */}
      <div className="relative mb-6" ref={searchRef}>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search users by username..."
            value={searchQuery}
            onChange={handleSearchChange}
            className="pl-9 pr-9"
          />
          {searchQuery && (
            <button
              onClick={handleClearSearch}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Autocomplete Dropdown */}
        {showDropdown && searchQuery.length >= 3 && (
          <Card className="absolute top-full z-50 mt-1 w-full overflow-hidden shadow-lg">
            {isSearching ? (
              <div className="p-4 text-center text-sm text-muted-foreground">
                Searching...
              </div>
            ) : searchResults.length > 0 ? (
              <div className="py-1">
                {searchResults.map((user) => (
                  <button
                    key={user.userId}
                    onClick={() => handleUserClick(user.username)}
                    className="flex w-full items-center justify-between px-4 py-2 text-left transition-colors hover:bg-muted"
                  >
                    <div className="flex flex-col gap-0.5">
                      <div className="font-medium">{user.username}</div>
                      <div className="text-xs text-muted-foreground">
                        {user.rank ? `Rank #${user.rank}` : 'Unranked'}
                      </div>
                    </div>
                    <div className="text-sm font-medium tabular-nums">
                      {formatCurrency(user.portfolioValue)}
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="p-4 text-center text-sm text-muted-foreground">
                No users found
              </div>
            )}
          </Card>
        )}
      </div>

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

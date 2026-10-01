'use client'

import { useState, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Search } from 'lucide-react'
import { TeamStockCard } from '@/components/team-stock-card'
import { StockDetail } from '@/components/stock-detail'
import type { TeamWithPricing } from './actions'
import type { Sport } from '@/lib/supabase/types'

interface MarketContentProps {
  teams: TeamWithPricing[]
  activeSports: Sport[]
}

type TabOption = 'all' | 'gainers' | 'losers' | 'alphabetical' | 'price'
type SportFilter = 'all' | Sport

const SPORT_EMOJI: Record<Sport, string> = {
  NFL: '🏈',
  NHL: '🏒',
  NBA: '🏀',
  MLB: '⚾',
}

export function MarketContent({ teams, activeSports }: MarketContentProps) {
  const searchParams = useSearchParams()
  const teamIdFromUrl = searchParams.get('team')

  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState<TabOption>('all')
  const [sportFilter, setSportFilter] = useState<SportFilter>('all')
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(
    teamIdFromUrl
  )
  const [prevTeamIdFromUrl, setPrevTeamIdFromUrl] = useState(teamIdFromUrl)

  // Auto-expand team from URL query parameter
  if (teamIdFromUrl !== prevTeamIdFromUrl) {
    setPrevTeamIdFromUrl(teamIdFromUrl)
    if (teamIdFromUrl) setExpandedTeamId(teamIdFromUrl)
  }

  // ...and scroll to it once it has rendered
  useEffect(() => {
    if (!teamIdFromUrl) return
    const timeoutId = setTimeout(() => {
      document
        .getElementById(`team-${teamIdFromUrl}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 100)
    return () => clearTimeout(timeoutId)
  }, [teamIdFromUrl])

  const filteredTeams = teams.filter((team) => {
    // Filter by search query
    const matchesSearch =
      team.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      team.teamName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      team.abbreviation.toLowerCase().includes(searchQuery.toLowerCase())

    // Filter by sport
    const matchesSport = sportFilter === 'all' || team.sport === sportFilter

    return matchesSearch && matchesSport
  })

  const getTabTeams = () => {
    const result = [...filteredTeams]

    switch (activeTab) {
      case 'all':
        // Sort by highest to lowest price
        return result.sort((a, b) => b.currentPrice - a.currentPrice)
      case 'gainers':
        // Filter gainers and sort by highest gainers
        return result
          .filter((t) => t.priceChange > 0)
          .sort((a, b) => b.priceChangePercent - a.priceChangePercent)
      case 'losers':
        // Filter losers and sort by biggest losers
        return result
          .filter((t) => t.priceChange < 0)
          .sort((a, b) => a.priceChangePercent - b.priceChangePercent)
      case 'alphabetical':
        // Sort A to Z
        return result.sort((a, b) => a.fullName.localeCompare(b.fullName))
      case 'price':
        // Sort by lowest to highest price
        return result.sort((a, b) => a.currentPrice - b.currentPrice)
      default:
        return result
    }
  }

  const tabTeams = getTabTeams()

  return (
    <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
      <div className="max-w-3xl mx-auto px-4 w-full space-y-6">
        {/* Sport Filter Tabs */}
        <Tabs
          value={sportFilter}
          onValueChange={(value) => setSportFilter(value as SportFilter)}
          className="w-full"
        >
          <TabsList
            className="grid w-full"
            style={{
              gridTemplateColumns: `repeat(${activeSports.length + 1}, 1fr)`,
            }}
          >
            <TabsTrigger value="all">All Sports</TabsTrigger>
            {activeSports.map((sport) => (
              <TabsTrigger key={sport} value={sport}>
                {SPORT_EMOJI[sport]} {sport}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            placeholder="Search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-12 h-12 bg-card border-border rounded-lg"
          />
        </div>

        {/* Category Tabs */}
        <div className="flex gap-2 border-b border-border overflow-x-auto pb-2">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === 'all'
                ? 'text-foreground border-b-2 border-primary -mb-[2px]'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            All
          </button>
          <button
            onClick={() => setActiveTab('gainers')}
            className={`px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === 'gainers'
                ? 'text-foreground border-b-2 border-primary -mb-[2px]'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Gainers
          </button>
          <button
            onClick={() => setActiveTab('losers')}
            className={`px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === 'losers'
                ? 'text-foreground border-b-2 border-primary -mb-[2px]'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Losers
          </button>
          <button
            onClick={() => setActiveTab('alphabetical')}
            className={`px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === 'alphabetical'
                ? 'text-foreground border-b-2 border-primary -mb-[2px]'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Alphabetical
          </button>
          <button
            onClick={() => setActiveTab('price')}
            className={`px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === 'price'
                ? 'text-foreground border-b-2 border-primary -mb-[2px]'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Price
          </button>
        </div>

        {/* Stock List */}
        <div className="space-y-0 divide-y divide-border">
          {tabTeams.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              {teams.length === 0
                ? 'No teams available.'
                : 'No teams found matching your search.'}
            </div>
          ) : (
            tabTeams.map((team) => {
              const isPositive = team.priceChange >= 0
              const changePercent = `${isPositive ? '+' : ''}${team.priceChangePercent.toFixed(2)}%`
              const isExpanded = expandedTeamId === team.id

              return (
                <div key={team.id} id={`team-${team.id}`}>
                  <TeamStockCard
                    name={team.fullName}
                    ticker={team.abbreviation}
                    color={team.color}
                    price={`$${team.currentPrice.toFixed(2)}`}
                    change={`${isPositive ? '+' : ''}$${Math.abs(team.priceChange).toFixed(2)}`}
                    changePercent={changePercent}
                    isPositive={isPositive}
                    isExpanded={isExpanded}
                    href={`/teams/${team.sport.toLowerCase()}/${team.abbreviation.toLowerCase()}`}
                    onClick={() =>
                      setExpandedTeamId(isExpanded ? null : team.id)
                    }
                  />
                  {isExpanded && <StockDetail team={team} />}
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}

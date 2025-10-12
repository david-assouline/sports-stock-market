'use client'

import { useState } from 'react'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Search, ArrowUpDown } from 'lucide-react'
import { TeamStockCard } from '@/components/team-stock-card'
import { StockDetail } from '@/components/stock-detail'
import type { TeamWithPricing } from './actions'

interface MarketContentProps {
  teams: TeamWithPricing[]
}

type SortOption =
  | 'price-high'
  | 'price-low'
  | 'change-high'
  | 'change-low'
  | 'name-asc'
  | 'name-desc'

export function MarketContent({ teams }: MarketContentProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState<'all' | 'gainers' | 'losers'>(
    'all'
  )
  const [sortOption, setSortOption] = useState<SortOption>('price-high')
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(null)

  const filteredTeams = teams.filter(
    (team) =>
      team.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      team.teamName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      team.abbreviation.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const sortTeams = (teamsToSort: TeamWithPricing[]) => {
    const sorted = [...teamsToSort]

    switch (sortOption) {
      case 'price-high':
        return sorted.sort((a, b) => b.currentPrice - a.currentPrice)
      case 'price-low':
        return sorted.sort((a, b) => a.currentPrice - b.currentPrice)
      case 'change-high':
        return sorted.sort(
          (a, b) => b.priceChangePercent - a.priceChangePercent
        )
      case 'change-low':
        return sorted.sort(
          (a, b) => a.priceChangePercent - b.priceChangePercent
        )
      case 'name-asc':
        return sorted.sort((a, b) => a.fullName.localeCompare(b.fullName))
      case 'name-desc':
        return sorted.sort((a, b) => b.fullName.localeCompare(a.fullName))
      default:
        return sorted
    }
  }

  const getTabTeams = () => {
    let filtered = filteredTeams

    if (activeTab === 'gainers') {
      filtered = filteredTeams.filter((t) => t.priceChange > 0)
    } else if (activeTab === 'losers') {
      filtered = filteredTeams.filter((t) => t.priceChange < 0)
    }

    return sortTeams(filtered)
  }

  const tabTeams = getTabTeams()

  return (
    <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
      <div className="max-w-3xl mx-auto px-4 w-full space-y-6">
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

        {/* Category Tabs & Sort */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex gap-2 border-b border-border overflow-x-auto pb-2 flex-1">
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
          </div>

          {/* Sort Dropdown */}
          <Select
            value={sortOption}
            onValueChange={(value) => setSortOption(value as SortOption)}
          >
            <SelectTrigger className="w-[220px] h-9 border-border">
              <ArrowUpDown className="w-4 h-4 mr-2" />
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="price-high">Price: High to Low</SelectItem>
              <SelectItem value="price-low">Price: Low to High</SelectItem>
              <SelectItem value="change-high">Change: High to Low</SelectItem>
              <SelectItem value="change-low">Change: Low to High</SelectItem>
              <SelectItem value="name-asc">Name: A to Z</SelectItem>
              <SelectItem value="name-desc">Name: Z to A</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Stock List */}
        <div className="space-y-0 divide-y divide-border">
          {tabTeams.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              {teams.length === 0
                ? 'No teams available. Run the pricing cron to populate data.'
                : 'No teams found matching your search.'}
            </div>
          ) : (
            tabTeams.map((team) => {
              const isPositive = team.priceChange >= 0
              const changePercent = `${isPositive ? '+' : ''}${team.priceChangePercent.toFixed(2)}%`
              const isExpanded = expandedTeamId === team.id

              return (
                <div key={team.id}>
                  <TeamStockCard
                    name={team.fullName}
                    ticker={team.abbreviation}
                    price={`$${team.currentPrice.toFixed(2)}`}
                    change={`${isPositive ? '+' : ''}$${Math.abs(team.priceChange).toFixed(2)}`}
                    changePercent={changePercent}
                    isPositive={isPositive}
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

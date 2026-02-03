'use client'

import * as React from 'react'
import { TeamAvatar } from '@/components/team-avatar'
import type { TeamWithPricing } from '@/app/market/actions'
import { useRouter } from 'next/navigation'

const SPORT_EMOJI: Record<string, string> = {
  NFL: '🏈',
  NHL: '🏒',
  NBA: '🏀',
}

interface TickerBarProps {
  teams: TeamWithPricing[]
}

export function TickerBar({ teams }: TickerBarProps) {
  const router = useRouter()
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  if (teams.length === 0 || !mounted) {
    return <div className="h-[52px] bg-muted/30 border-t border-border" />
  }

  // Duplicate teams array to create seamless infinite loop
  const duplicatedTeams = [...teams, ...teams]

  const handleTickerClick = (teamId: string) => {
    router.push(`/market?team=${teamId}`)
  }

  return (
    <div className="relative overflow-hidden bg-muted/30 border-t border-border">
      <div className="ticker-track py-2">
        {duplicatedTeams.map((team, index) => {
          const isPositive = team.priceChange >= 0
          return (
            <button
              key={`${team.id}-${index}`}
              onClick={() => handleTickerClick(team.id)}
              className="ticker-item inline-flex items-center gap-2 px-4 py-1 hover:bg-accent/50 rounded transition-colors cursor-pointer"
            >
              <span className="text-xs">{SPORT_EMOJI[team.sport] || '⚽'}</span>
              <TeamAvatar
                ticker={team.abbreviation}
                color={team.color}
                size="sm"
              />
              <span className="font-bold text-sm tabular-nums">
                ${team.currentPrice.toFixed(2)}
              </span>
              <span
                className={`text-xs font-medium tabular-nums ${isPositive ? 'text-success' : 'text-destructive'}`}
              >
                {isPositive ? '+' : ''}
                {team.priceChangePercent.toFixed(2)}%
              </span>
            </button>
          )
        })}
      </div>
      <style jsx>{`
        .ticker-track {
          display: inline-flex;
          animation: scroll 240s linear infinite;
          will-change: transform;
        }

        .ticker-track:hover {
          animation-play-state: paused;
        }

        .ticker-item {
          white-space: nowrap;
          flex-shrink: 0;
        }

        @keyframes scroll {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-50%);
          }
        }
      `}</style>
    </div>
  )
}

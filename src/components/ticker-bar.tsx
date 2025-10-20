'use client'

import { TeamAvatar } from '@/components/team-avatar'
import type { TeamWithPricing } from '@/app/market/actions'
import { useRouter } from 'next/navigation'

interface TickerBarProps {
  teams: TeamWithPricing[]
}

export function TickerBar({ teams }: TickerBarProps) {
  const router = useRouter()

  if (teams.length === 0) {
    return null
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
              <TeamAvatar
                ticker={team.abbreviation}
                color={team.color}
                size="sm"
              />
              <span className="font-semibold text-sm">{team.abbreviation}</span>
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
          animation: scroll 180s linear infinite;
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

        @media (max-width: 768px) {
          .ticker-track {
            animation-duration: 40s;
          }
        }
      `}</style>
    </div>
  )
}

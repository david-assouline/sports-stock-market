'use client'

import { useState } from 'react'
import { formatPercent } from '@sporty/brand'
import { Coins } from '@/components/coin'
import { TeamAvatar } from '@/components/team-avatar'
import type { WebsiteTeam } from '@/lib/services/website-data'

export function TeamDemo({ teams }: { teams: WebsiteTeam[] }) {
  const [teamId, setTeamId] = useState(
    teams.find((t) => t.abbreviation === 'LAD')?.id ?? teams[0]?.id
  )
  const [shares, setShares] = useState(10)
  const [move, setMove] = useState(20)
  const team = teams.find((t) => t.id === teamId) ?? teams[0]
  if (!team)
    return (
      <p className="text-text-2">
        Team prices are temporarily unavailable. Try again shortly.
      </p>
    )
  const max = Math.max(1, Math.min(100, Math.floor(1000 / team.price)))
  const quantity = Math.min(shares, max)
  const cost = quantity * team.price
  const value = cost * (1 + move / 100)
  const gain = value - cost
  const history = [...team.sparkline, team.price]
  const low = Math.min(...history)
  const high = Math.max(...history)
  const points = history
    .map(
      (price, i) =>
        `${(i / Math.max(1, history.length - 1)) * 600},${100 - ((price - low) / (high - low || 1)) * 80}`
    )
    .join(' ')

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
      <div>
        <label htmlFor="demo-team" className="mb-3 block text-sm text-text-2">
          Choose a team
        </label>
        <select
          id="demo-team"
          value={team.id}
          onChange={(e) => setTeamId(e.target.value)}
          className="mb-6 h-12 w-full rounded-lg border border-border bg-surface px-3 text-foreground"
        >
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.full_name}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-4">
          <TeamAvatar
            ticker={team.abbreviation}
            color={team.color}
            secondary={team.secondary_color}
            size="lg"
          />
          <div>
            <h3 className="text-xl font-bold">{team.full_name}</h3>
            <Coins
              value={team.price}
              decimals={2}
              className="mt-1 text-3xl font-bold"
            />
          </div>
        </div>
        {history.length > 1 ? (
          <svg
            viewBox="0 0 600 120"
            role="img"
            aria-label={`${team.full_name} recent share prices`}
            className="my-6 h-28 w-full"
          >
            <polyline
              points={points}
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              className="text-text-2"
            />
          </svg>
        ) : (
          <p className="my-8 text-sm text-text-3">
            Price history is still building.
          </p>
        )}
        <p className="text-xs text-text-3">
          Actual share price and recent daily prices. This preview doesn’t place
          trades.
        </p>
      </div>
      <div className="rounded-2xl bg-surface p-6 sm:p-8">
        <label
          htmlFor="demo-shares"
          className="flex justify-between font-semibold"
        >
          <span>Shares</span>
          <span className="font-mono">{quantity}</span>
        </label>
        <input
          id="demo-shares"
          type="range"
          min={1}
          max={max}
          value={quantity}
          onChange={(e) => setShares(Number(e.target.value))}
          className="my-5 h-6 w-full accent-foreground"
        />
        <p className="mb-8 text-sm text-text-2">
          Cost <Coins value={cost} decimals={2} /> out of your starting{' '}
          <Coins value={1000} />.
        </p>
        <p className="mb-3 text-sm text-text-2">
          What if the share price moves?
        </p>
        <div className="flex gap-2">
          {[-20, 0, 20].map((pct) => (
            <button
              key={pct}
              type="button"
              aria-pressed={move === pct}
              onClick={() => setMove(pct)}
              className={`h-11 flex-1 rounded-lg font-mono text-sm ${move === pct ? 'bg-ink text-on-ink' : 'border border-border'}`}
            >
              {formatPercent(pct)}
            </button>
          ))}
        </div>
        <div
          className="mt-8 flex items-end justify-between gap-4"
          aria-live="polite"
          aria-atomic="true"
        >
          <div>
            <p className="mb-2 text-sm text-text-2">
              Your shares could be worth
            </p>
            <Coins
              value={value}
              decimals={2}
              className="text-3xl font-bold tracking-tight"
            />
          </div>
          <Coins
            value={gain}
            signed
            decimals={2}
            className={`text-lg font-semibold ${gain < 0 ? 'text-loss' : gain > 0 ? 'text-gain' : 'text-text-2'}`}
          />
        </div>
      </div>
    </div>
  )
}

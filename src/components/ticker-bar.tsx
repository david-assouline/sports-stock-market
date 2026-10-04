'use client'

import * as React from 'react'
import { TeamAvatar } from '@/components/team-avatar'
import type { TeamWithPricing } from '@/lib/services/market-data'
import { useRouter } from 'next/navigation'
import { useIsClient } from '@/hooks/use-is-client'
import { formatPercent } from '@sporty/brand'
import { Coins } from '@/components/coin'

const AUTO_SCROLL_SPEED = 0.5 // px per frame at 60fps
const MOMENTUM_FRICTION = 0.92 // velocity decay per frame

interface TickerBarProps {
  teams: TeamWithPricing[]
}

export function TickerBar({ teams }: TickerBarProps) {
  const router = useRouter()
  const mounted = useIsClient()
  const trackRef = React.useRef<HTMLDivElement>(null)
  const offsetRef = React.useRef(0)
  const halfWidthRef = React.useRef(0)
  const isHovered = React.useRef(false)
  const isDragging = React.useRef(false)
  const velocity = React.useRef(0)
  const dragStartX = React.useRef(0)
  const dragStartOffset = React.useRef(0)
  const lastX = React.useRef(0)
  const lastT = React.useRef(0)
  const hasDragged = React.useRef(false)

  React.useEffect(() => {
    if (!mounted || !trackRef.current) return
    const track = trackRef.current

    let rafId: number
    const animate = () => {
      // Lazy-measure halfWidth once layout is ready
      if (halfWidthRef.current === 0 && track.scrollWidth > 0) {
        halfWidthRef.current = track.scrollWidth / 2
      }

      const W = halfWidthRef.current
      if (!isDragging.current && W > 0) {
        if (Math.abs(velocity.current) > 0.1) {
          offsetRef.current += velocity.current
          velocity.current *= MOMENTUM_FRICTION
        } else if (!isHovered.current) {
          velocity.current = 0
          offsetRef.current -= AUTO_SCROLL_SPEED
        }
        // Seamless wrap into [-W, 0)
        offsetRef.current = (((offsetRef.current % W) + W) % W) - W
        track.style.transform = `translateX(${offsetRef.current}px)`
      }

      rafId = requestAnimationFrame(animate)
    }

    rafId = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(rafId)
  }, [mounted])

  if (teams.length === 0 || !mounted) {
    return <div className="h-[60px] border-t border-border bg-surface" />
  }

  const duplicatedTeams = [...teams, ...teams]

  const handlePointerDown = (e: React.PointerEvent) => {
    isDragging.current = true
    hasDragged.current = false
    velocity.current = 0
    dragStartX.current = e.clientX
    dragStartOffset.current = offsetRef.current
    lastX.current = e.clientX
    lastT.current = e.timeStamp
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging.current || !trackRef.current) return
    const delta = e.clientX - dragStartX.current
    if (Math.abs(delta) > 3) hasDragged.current = true

    const dt = e.timeStamp - lastT.current
    if (dt > 0) {
      // Normalize velocity to ~60fps (16ms per frame)
      velocity.current = ((e.clientX - lastX.current) / dt) * 16
    }
    lastX.current = e.clientX
    lastT.current = e.timeStamp

    const newOffset = dragStartOffset.current + delta
    offsetRef.current = newOffset
    trackRef.current.style.transform = `translateX(${newOffset}px)`
  }

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDragging.current) return
    isDragging.current = false
    // Normalize back into valid range so RAF wrapping works cleanly
    const W = halfWidthRef.current
    if (W > 0) {
      offsetRef.current = (((offsetRef.current % W) + W) % W) - W
    }
    // Navigate on click (no drag). Use elementFromPoint because setPointerCapture
    // redirects pointer events to the outer div, suppressing child button clicks.
    if (!hasDragged.current) {
      const el = document.elementFromPoint(e.clientX, e.clientY)
      const button = el?.closest('[data-team-index]')
      if (button) {
        const idx = parseInt(button.getAttribute('data-team-index') ?? '0', 10)
        const team = teams[idx % teams.length]
        if (team) {
          router.push(
            `/teams/${team.sport.toLowerCase()}/${team.abbreviation.toLowerCase()}`
          )
        }
      }
    }
  }

  return (
    <div
      className="relative cursor-grab select-none overflow-hidden border-t border-border bg-surface active:cursor-grabbing"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onMouseEnter={() => {
        isHovered.current = true
      }}
      onMouseLeave={() => {
        isHovered.current = false
      }}
    >
      <div ref={trackRef} className="inline-flex py-2 will-change-transform">
        {duplicatedTeams.map((team, index) => {
          const isPositive = team.priceChange >= 0
          return (
            <button
              key={`${team.id}-${index}`}
              type="button"
              data-team-index={index}
              className="inline-flex h-11 items-center gap-2 rounded-md px-3 hover:bg-background"
              draggable={false}
            >
              <span className="font-mono text-[11px] tracking-wide text-text-3">
                {team.sport}
              </span>
              <TeamAvatar
                ticker={team.abbreviation}
                color={team.color}
                secondary={team.secondaryColor}
                size="sm"
              />
              <Coins
                value={team.currentPrice}
                decimals={2}
                className="text-sm font-bold"
              />
              <span
                className={`font-mono text-xs ${team.priceChangePercent === 0 ? 'text-text-3' : isPositive ? 'text-gain' : 'text-loss'}`}
              >
                {formatPercent(team.priceChangePercent)}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

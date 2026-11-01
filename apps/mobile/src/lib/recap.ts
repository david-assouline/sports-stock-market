import { useAuth } from '@/lib/auth'
import { n, useQuery } from '@/lib/queries'
import { supabase } from '@/lib/supabase'

export interface RecapTeam {
  teamId: string
  teamName: string
  /** Sporty Coins the week's price move made (or cost) on the holding. */
  move: number
  pct: number
}

export interface WeeklyRecap {
  weekStart: string
  weekEnd: string
  startValue: number
  endValue: number
  change: number
  changePct: number | null
  best: RecapTeam | null
  worst: RecapTeam | null
  rankStart: number
  rankEnd: number
  players: number
  calls: { wins: number; losses: number }
}

interface RecapTeamRow {
  team_id: string
  team_name: string
  move: number | string
  pct: number | string
}

const toTeam = (r: RecapTeamRow | null | undefined): RecapTeam | null =>
  r
    ? {
        teamId: r.team_id,
        teamName: r.team_name,
        move: n(r.move),
        pct: n(r.pct),
      }
    : null

/** Last full week (Monday to Sunday, New York), or null before there is one. */
export function useWeeklyRecap(enabled = true) {
  const { session } = useAuth()
  return useQuery(
    'weekly-recap',
    async (): Promise<WeeklyRecap | null> => {
      const { data, error } = await supabase.rpc('get_weekly_recap')
      if (error) throw new Error(error.message)
      if (!data) return null
      return {
        weekStart: data.week_start,
        weekEnd: data.week_end,
        startValue: n(data.start_value),
        endValue: n(data.end_value),
        change: n(data.change),
        changePct: data.change_pct === null ? null : n(data.change_pct),
        best: toTeam(data.best),
        worst: toTeam(data.worst),
        rankStart: n(data.rank_start),
        rankEnd: n(data.rank_end),
        players: n(data.players),
        calls: { wins: n(data.calls?.wins), losses: n(data.calls?.losses) },
      }
    },
    enabled && !!session
  )
}

/** "Oct 26 – Nov 1" from two calendar dates. */
export function weekRangeLabel(start: string, end: string): string {
  const fmt = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    })
  return `${fmt(start)} – ${fmt(end)}`
}

/** "▲ 10 to #37", "▼ 3 to #52", "Held at #37" (rank 1 is best). */
export function rankMoveLabel(start: number, end: number): string {
  const places = start - end
  if (places === 0) return `Held at #${end}`
  return `${places > 0 ? '▲' : '▼'} ${Math.abs(places)} to #${end}`
}

/** Home shows the recap card early in the week (Monday to Wednesday). */
export function isRecapWindow(now: Date): boolean {
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    weekday: 'short',
  }).format(now)
  return weekday === 'Mon' || weekday === 'Tue' || weekday === 'Wed'
}

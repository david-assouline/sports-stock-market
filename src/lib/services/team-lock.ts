/**
 * TEAM LOCK SERVICE
 *
 * Locks teams before and during games to prevent trading
 */

import { createClient } from '@supabase/supabase-js'
import type { Team, Game } from '@/lib/supabase/types'

export interface TeamLockResult {
  teamsLocked: number
  teamsUnlocked: number
  errors: string[]
}

export interface TeamLockStatus {
  locked: boolean
  reason?: string
  gameDate?: Date
}

/**
 * Check if a team is currently locked for trading
 */
export async function isTeamLocked(teamId: string): Promise<TeamLockStatus> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseServiceKey) {
    return { locked: false }
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey)

  const { data: teamData } = await supabase
    .from('teams')
    .select('is_locked, lock_reason, locked_until')
    .eq('id', teamId)
    .single()

  const team = teamData as Pick<
    Team,
    'is_locked' | 'lock_reason' | 'locked_until'
  > | null

  if (!team) {
    return { locked: false }
  }

  // Check if lock has expired
  if (team.locked_until && new Date(team.locked_until) < new Date()) {
    return { locked: false }
  }

  return {
    locked: team.is_locked,
    reason: team.lock_reason || undefined,
    gameDate: team.locked_until ? new Date(team.locked_until) : undefined,
  }
}

/**
 * Lock teams that have upcoming or in-progress games
 * Should be called periodically (e.g., every hour)
 */
export async function lockUpcomingTeams(): Promise<TeamLockResult> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseServiceKey) {
    return {
      teamsLocked: 0,
      teamsUnlocked: 0,
      errors: ['Supabase not configured'],
    }
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey)

  const result: TeamLockResult = {
    teamsLocked: 0,
    teamsUnlocked: 0,
    errors: [],
  }

  try {
    const now = new Date()
    const lockWindow = new Date(now.getTime() + 2 * 60 * 60 * 1000) // 2 hours from now

    // Get games that are upcoming (within 2 hours) or in progress
    const { data: gamesData, error: gamesError } = await supabase
      .from('games')
      .select('*')
      .or(
        `status.eq.IN_PROGRESS,and(status.eq.SCHEDULED,game_date.lte.${lockWindow.toISOString()})`
      )

    if (gamesError) {
      result.errors.push(`Failed to fetch games: ${gamesError.message}`)
      return result
    }

    const games = gamesData as Game[]

    // Get all team IDs that should be locked
    const teamsToLock = new Set<string>()
    const lockReasons = new Map<string, { reason: string; until: string }>()

    for (const game of games) {
      const isInProgress = game.status === 'IN_PROGRESS'
      const reason = isInProgress ? 'Game in progress' : 'Game starting soon'
      const lockUntil = isInProgress
        ? new Date(now.getTime() + 4 * 60 * 60 * 1000).toISOString() // 4 hours for in-progress
        : game.game_date

      teamsToLock.add(game.home_team_id)
      teamsToLock.add(game.away_team_id)
      lockReasons.set(game.home_team_id, { reason, until: lockUntil })
      lockReasons.set(game.away_team_id, { reason, until: lockUntil })
    }

    // Lock teams
    for (const teamId of teamsToLock) {
      const lockInfo = lockReasons.get(teamId)
      if (!lockInfo) continue

      const { error } = await supabase
        .from('teams')
        .update({
          is_locked: true,
          lock_reason: lockInfo.reason,
          locked_until: lockInfo.until,
        })
        .eq('id', teamId)

      if (error) {
        result.errors.push(`Failed to lock team ${teamId}: ${error.message}`)
      } else {
        result.teamsLocked++
      }
    }

    // Unlock teams whose lock has expired
    const { data: lockedTeamsData } = await supabase
      .from('teams')
      .select('id, locked_until')
      .eq('is_locked', true)
      .lt('locked_until', now.toISOString())

    const expiredTeams = (lockedTeamsData || []) as Pick<
      Team,
      'id' | 'locked_until'
    >[]

    for (const team of expiredTeams) {
      if (!teamsToLock.has(team.id)) {
        const { error } = await supabase
          .from('teams')
          .update({
            is_locked: false,
            lock_reason: null,
            locked_until: null,
          })
          .eq('id', team.id)

        if (error) {
          result.errors.push(
            `Failed to unlock team ${team.id}: ${error.message}`
          )
        } else {
          result.teamsUnlocked++
        }
      }
    }
  } catch (err) {
    result.errors.push(
      `Lock operation failed: ${err instanceof Error ? err.message : 'Unknown error'}`
    )
  }

  return result
}

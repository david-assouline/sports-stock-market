/**
 * TEAM LOCK SERVICE
 *
 * Locks teams before and during games to prevent trading
 */

import { createClient } from '@supabase/supabase-js'
import { normalizeTeamName } from '@/lib/config/team-name-mapping'
import { ELIMINATED_LOCK_REASON } from '@/lib/services/lock-reasons'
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
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    return { locked: false }
  }

  const supabase = createClient(supabaseUrl, supabaseKey)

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

  // An elimination lock has no expiry; only pricing clears it.
  if (team.is_locked && team.lock_reason === ELIMINATED_LOCK_REASON) {
    return { locked: true, reason: team.lock_reason }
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
 * Determine if a game is in progress (not completed but has scores)
 */
function isGameInProgress(game: Game): boolean {
  return !game.completed && game.scores !== null && game.scores.length > 0
}

/**
 * Lock teams that have upcoming or in-progress games
 * Should be called periodically (e.g., every hour)
 */
export async function lockUpcomingTeams(): Promise<TeamLockResult> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    return {
      teamsLocked: 0,
      teamsUnlocked: 0,
      errors: ['Supabase not configured'],
    }
  }

  const supabase = createClient(supabaseUrl, supabaseKey)

  const result: TeamLockResult = {
    teamsLocked: 0,
    teamsUnlocked: 0,
    errors: [],
  }

  try {
    const now = new Date()
    const lockWindow = new Date(now.getTime() + 2 * 60 * 60 * 1000) // 2 hours from now

    // Get games that are not completed and starting within 2 hours (or already started)
    const { data: gamesData, error: gamesError } = await supabase
      .from('games')
      .select('*')
      .eq('completed', false)
      .lte('commence_time', lockWindow.toISOString())

    if (gamesError) {
      result.errors.push(`Failed to fetch games: ${gamesError.message}`)
      return result
    }

    const games = gamesData as Game[]

    // Build a map of team full_name -> team ID
    const { data: teamsData, error: teamsError } = await supabase
      .from('teams')
      .select('id, full_name, sport, is_locked, lock_reason')

    if (teamsError) {
      result.errors.push(`Failed to fetch teams: ${teamsError.message}`)
      return result
    }

    const teams = teamsData as Pick<
      Team,
      'id' | 'full_name' | 'sport' | 'is_locked' | 'lock_reason'
    >[]
    const teamNameToId = new Map<string, string>()
    // Eliminated teams stay locked with pricing's reason and no expiry. A game
    // lock would replace that reason and give the sweep below an expiry to
    // clear, reopening trading on a team priced at 0.
    const eliminated = new Set<string>()
    for (const team of teams) {
      teamNameToId.set(team.full_name, team.id)
      if (team.is_locked && team.lock_reason === ELIMINATED_LOCK_REASON)
        eliminated.add(team.id)
    }

    // Track which teams should be locked
    const teamsToLock = new Set<string>()
    const lockReasons = new Map<string, { reason: string; until: string }>()

    for (const game of games) {
      const inProgress = isGameInProgress(game)
      const reason = inProgress ? 'Game in progress' : 'Game starting soon'
      const lockUntil = inProgress
        ? new Date(now.getTime() + 4 * 60 * 60 * 1000).toISOString() // 4 hours for in-progress
        : game.commence_time

      // Normalize team names from API to match database
      const homeTeamName = normalizeTeamName(game.home_team, game.sport_title)
      const awayTeamName = normalizeTeamName(game.away_team, game.sport_title)

      // Look up team IDs
      const homeTeamId = teamNameToId.get(homeTeamName)
      const awayTeamId = teamNameToId.get(awayTeamName)

      if (homeTeamId) {
        teamsToLock.add(homeTeamId)
        lockReasons.set(homeTeamId, { reason, until: lockUntil })
      } else {
        result.errors.push(
          `Unknown team: ${game.home_team} (normalized: ${homeTeamName})`
        )
      }

      if (awayTeamId) {
        teamsToLock.add(awayTeamId)
        lockReasons.set(awayTeamId, { reason, until: lockUntil })
      } else {
        result.errors.push(
          `Unknown team: ${game.away_team} (normalized: ${awayTeamName})`
        )
      }
    }

    // Lock teams
    for (const teamId of teamsToLock) {
      const lockInfo = lockReasons.get(teamId)
      if (!lockInfo || eliminated.has(teamId)) continue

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
    const { data: lockedTeamsData, error: lockedTeamsError } = await supabase
      .from('teams')
      .select('id, locked_until, lock_reason')
      .eq('is_locked', true)
      .lt('locked_until', now.toISOString())

    if (lockedTeamsError) {
      result.errors.push(
        `Failed to fetch expired locks: ${lockedTeamsError.message}`
      )
      return result
    }

    const expiredTeams = (lockedTeamsData || []) as Pick<
      Team,
      'id' | 'locked_until' | 'lock_reason'
    >[]

    for (const team of expiredTeams) {
      if (team.lock_reason === ELIMINATED_LOCK_REASON) continue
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

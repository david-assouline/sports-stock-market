/**
 * TEAM LOCK MANAGEMENT
 *
 * Functions for managing team trading locks based on game schedules.
 * Teams are locked when:
 * - Game starts within 2 hours
 * - Game is in progress
 */

import mongoose from 'mongoose'
import connectDB from '@/lib/db/mongoose'
import GameModel from '@/lib/db/models/Game'
import TeamModel from '@/lib/db/models/Team'

// ============================================================================
// LOCK MANAGEMENT
// ============================================================================

/**
 * Helper function to get teams that should be locked based on game schedule
 */
async function getTeamsToLock(options: { timeWindowHours: number }): Promise<{
  teamIdsToLock: Set<string>
  teamLockInfo: Map<string, { reason: string; gameId: string; gameDate: Date }>
  gamesCount: number
}> {
  const now = new Date()
  const futureTime = new Date(
    now.getTime() + options.timeWindowHours * 60 * 60 * 1000
  )

  // Build query for games that should trigger locks
  const lockingGames = await GameModel.find({
    $or: [
      {
        status: 'SCHEDULED',
        gameDate: { $lte: futureTime },
      },
      {
        status: 'IN_PROGRESS',
      },
    ],
  }).lean()

  // Collect all team IDs that should be locked
  const teamIdsToLock = new Set<string>()
  const teamLockInfo = new Map<
    string,
    { reason: string; gameId: string; gameDate: Date }
  >()

  for (const game of lockingGames) {
    const homeTeamId = game.homeTeamId.toString()
    const awayTeamId = game.awayTeamId.toString()

    // Determine lock reason based on game status
    let homeReason = ''
    let awayReason = ''

    if (game.status === 'SCHEDULED') {
      const gameTime = new Date(game.gameDate).toLocaleString('en-US', {
        weekday: 'short',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: 'America/New_York',
      })
      homeReason = `Upcoming game vs ${game.awayTeamName} on ${gameTime} ET`
      awayReason = `Upcoming game vs ${game.homeTeamName} on ${gameTime} ET`
    } else if (game.status === 'IN_PROGRESS') {
      homeReason = `Game in progress vs ${game.awayTeamName}`
      awayReason = `Game in progress vs ${game.homeTeamName}`
    }

    // Add home team to lock list
    teamIdsToLock.add(homeTeamId)
    teamLockInfo.set(homeTeamId, {
      reason: homeReason,
      gameId: game._id.toString(),
      gameDate: game.gameDate,
    })

    // Add away team to lock list
    teamIdsToLock.add(awayTeamId)
    teamLockInfo.set(awayTeamId, {
      reason: awayReason,
      gameId: game._id.toString(),
      gameDate: game.gameDate,
    })
  }

  return {
    teamIdsToLock,
    teamLockInfo,
    gamesCount: lockingGames.length,
  }
}

/**
 * Lock teams with upcoming or in-progress games (does NOT unlock teams)
 * Called frequently by update-prices cron to ensure teams get locked as games approach
 */
export async function lockUpcomingTeams(): Promise<{
  teamsLocked: number
  errors: string[]
}> {
  await connectDB()

  try {
    // Get teams to lock (2 hour window)
    const { teamIdsToLock, teamLockInfo, gamesCount } = await getTeamsToLock({
      timeWindowHours: 2,
    })

    console.log(
      `[TEAM_LOCK] Found ${gamesCount} upcoming/in-progress games requiring locks`
    )

    const errors: string[] = []
    let teamsLocked = 0

    // Lock teams that should be locked (but don't unlock any teams)
    for (const teamId of teamIdsToLock) {
      const lockInfo = teamLockInfo.get(teamId)
      if (!lockInfo) continue

      try {
        const result = await TeamModel.updateOne(
          { _id: new mongoose.Types.ObjectId(teamId) },
          {
            $set: {
              isLocked: true,
              lockReason: lockInfo.reason,
              nextGameId: new mongoose.Types.ObjectId(lockInfo.gameId),
              lockedUntil: lockInfo.gameDate,
            },
          }
        )

        if (result.modifiedCount > 0) {
          teamsLocked++
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Unknown error'
        errors.push(`Failed to lock team ${teamId}: ${msg}`)
      }
    }

    console.log(`[TEAM_LOCK] Locked ${teamsLocked} teams (upcoming games only)`)

    if (errors.length > 0) {
      console.error('[TEAM_LOCK] Errors:', errors)
    }

    return {
      teamsLocked,
      errors,
    }
  } catch (error) {
    console.error('[TEAM_LOCK] Failed to lock upcoming teams:', error)
    throw error
  }
}

/**
 * Check if a specific team is currently locked
 */
export async function isTeamLocked(teamId: string): Promise<{
  locked: boolean
  reason?: string
  gameDate?: Date
}> {
  await connectDB()

  try {
    const team = await TeamModel.findById(teamId).lean()

    if (!team) {
      throw new Error('Team not found')
    }

    return {
      locked: team.isLocked || false,
      reason: team.lockReason || undefined,
      gameDate: team.lockedUntil || undefined,
    }
  } catch (error) {
    console.error('[TEAM_LOCK] Failed to check team lock status:', error)
    throw error
  }
}

/**
 * Unlock specific teams (called after dividend processing)
 */
export async function unlockTeams(teamIds: string[]): Promise<number> {
  await connectDB()

  try {
    const objectIds = teamIds.map((id) => new mongoose.Types.ObjectId(id))

    const result = await TeamModel.updateMany(
      { _id: { $in: objectIds } },
      {
        $set: {
          isLocked: false,
          lockReason: null,
          nextGameId: null,
          lockedUntil: null,
        },
      }
    )

    console.log(`[TEAM_LOCK] Unlocked ${result.modifiedCount} teams`)
    return result.modifiedCount
  } catch (error) {
    console.error('[TEAM_LOCK] Failed to unlock teams:', error)
    throw error
  }
}

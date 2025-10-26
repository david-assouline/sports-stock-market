/**
 * TEAM LOCK MANAGEMENT
 *
 * Functions for managing team trading locks based on game schedules.
 * Teams are locked when:
 * - Game starts within 6 hours
 * - Game is in progress
 * - Game is final but dividends not yet processed
 */

import mongoose from 'mongoose'
import connectDB from '@/lib/db/mongoose'
import GameModel from '@/lib/db/models/Game'
import TeamModel from '@/lib/db/models/Team'

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export interface TeamLockUpdate {
  teamsLocked: number
  teamsUnlocked: number
  errors: string[]
}

// ============================================================================
// LOCK MANAGEMENT
// ============================================================================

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
    const now = new Date()
    const sixHoursFromNow = new Date(now.getTime() + 6 * 60 * 60 * 1000)

    // Find games that should trigger a lock:
    // 1. Games starting within 6 hours (status = SCHEDULED, gameDate <= 6 hours from now)
    // 2. Games in progress (status = IN_PROGRESS)
    // Note: We do NOT lock for FINAL games here - that's handled by process-dividends
    const lockingGames = await GameModel.find({
      $or: [
        {
          status: 'SCHEDULED',
          gameDate: { $lte: sixHoursFromNow },
        },
        {
          status: 'IN_PROGRESS',
        },
      ],
    }).lean()

    console.log(
      `[TEAM_LOCK] Found ${lockingGames.length} upcoming/in-progress games requiring locks`
    )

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

      // Lock home team
      teamIdsToLock.add(homeTeamId)
      teamLockInfo.set(homeTeamId, {
        reason: homeReason,
        gameId: game._id.toString(),
        gameDate: game.gameDate,
      })

      // Lock away team
      teamIdsToLock.add(awayTeamId)
      teamLockInfo.set(awayTeamId, {
        reason: awayReason,
        gameId: game._id.toString(),
        gameDate: game.gameDate,
      })
    }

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
 * Update all team lock statuses based on current game schedule
 * Called by cron after syncing games and after processing dividends
 */
export async function updateTeamLocks(): Promise<TeamLockUpdate> {
  await connectDB()

  try {
    const now = new Date()
    const sixHoursFromNow = new Date(now.getTime() + 6 * 60 * 60 * 1000)

    // Find all games that should trigger a lock:
    // 1. Games starting within 6 hours (status = SCHEDULED, gameDate <= 6 hours from now)
    // 2. Games in progress (status = IN_PROGRESS)
    // 3. Games finished but dividends not processed (status = FINAL, dividendProcessed = false)
    const lockingGames = await GameModel.find({
      $or: [
        {
          status: 'SCHEDULED',
          gameDate: { $lte: sixHoursFromNow },
        },
        {
          status: 'IN_PROGRESS',
        },
        {
          status: 'FINAL',
          dividendProcessed: false,
        },
      ],
    }).lean()

    console.log(
      `[TEAM_LOCK] Found ${lockingGames.length} games requiring team locks`
    )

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
      let reason = ''
      if (game.status === 'SCHEDULED') {
        const gameTime = new Date(game.gameDate).toLocaleString('en-US', {
          weekday: 'short',
          hour: 'numeric',
          minute: '2-digit',
          timeZone: 'America/New_York',
        })
        reason = `Upcoming game vs ${game.awayTeamName} on ${gameTime} ET`
      } else if (game.status === 'IN_PROGRESS') {
        reason = `Game in progress vs ${game.awayTeamName}`
      } else if (game.status === 'FINAL') {
        reason = `Processing dividends for game vs ${game.awayTeamName}`
      }

      // Lock home team
      teamIdsToLock.add(homeTeamId)
      teamLockInfo.set(homeTeamId, {
        reason: reason.replace(game.awayTeamName, game.awayTeamName),
        gameId: game._id.toString(),
        gameDate: game.gameDate,
      })

      // Lock away team (with opponent swapped)
      teamIdsToLock.add(awayTeamId)
      teamLockInfo.set(awayTeamId, {
        reason: reason.replace(game.awayTeamName, game.homeTeamName),
        gameId: game._id.toString(),
        gameDate: game.gameDate,
      })
    }

    const errors: string[] = []
    let teamsLocked = 0
    let teamsUnlocked = 0

    // Lock teams that should be locked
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

    // Unlock all teams NOT in the locked set
    try {
      const unlockedTeamIds = Array.from(teamIdsToLock).map(
        (id) => new mongoose.Types.ObjectId(id)
      )

      const unlockResult = await TeamModel.updateMany(
        {
          _id: { $nin: unlockedTeamIds },
          isLocked: true, // Only update teams that are currently locked
        },
        {
          $set: {
            isLocked: false,
            lockReason: null,
            nextGameId: null,
            lockedUntil: null,
          },
        }
      )

      teamsUnlocked = unlockResult.modifiedCount
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unknown error'
      errors.push(`Failed to unlock teams: ${msg}`)
    }

    console.log(
      `[TEAM_LOCK] Locked: ${teamsLocked}, Unlocked: ${teamsUnlocked}`
    )

    if (errors.length > 0) {
      console.error('[TEAM_LOCK] Errors:', errors)
    }

    return {
      teamsLocked,
      teamsUnlocked,
      errors,
    }
  } catch (error) {
    console.error('[TEAM_LOCK] Failed to update team locks:', error)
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

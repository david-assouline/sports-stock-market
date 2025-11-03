/**
 * DIVIDEND OPERATIONS
 *
 * Functions for processing game results and paying dividends to users
 * who hold shares in winning teams.
 */

import mongoose from 'mongoose'
import connectDB from '@/lib/db/mongoose'
import GameModel, { type Game, type GameStatus } from '@/lib/db/models/Game'
import HoldingModel from '@/lib/db/models/Holding'
import UserModel from '@/lib/db/models/User'
import TransactionModel, {
  type TransactionType,
} from '@/lib/db/models/Transaction'
import DividendModel, { type Dividend } from '@/lib/db/models/Dividend'
import type { Sport } from '@/lib/db/types'

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export interface DividendProcessResult {
  success: boolean
  recipients: number
  totalPaid: number
  reason?: 'tie' | 'no_holders' | 'not_regular_season'
}

export interface DividendGameResult {
  gameId: mongoose.Types.ObjectId
  success: boolean
  recipients?: number
  totalPaid?: number
  reason?: string
  error?: string
}

export interface BatchDividendProcessResult {
  success: boolean
  processed: number
  errors: number
  results: DividendGameResult[]
}

// ============================================================================
// GAME OPERATIONS
// ============================================================================

/**
 * Create a new game
 */
export async function createGame(gameData: {
  sport: Sport
  gameDate: Date
  homeTeamId: string
  homeTeamName: string
  awayTeamId: string
  awayTeamName: string
  externalGameId?: string
  dividendAmount?: number
}) {
  await connectDB()

  const game = await GameModel.create(gameData)
  return game._id
}

/**
 * Update game result (called when game finishes)
 */
export async function updateGameResult(
  gameId: string,
  homeScore: number,
  awayScore: number,
  status: GameStatus = 'FINAL'
) {
  await connectDB()

  const game = await GameModel.findById(gameId)
  if (!game) {
    throw new Error('Game not found')
  }

  // Determine winner (null if tie)
  const winnerTeamId =
    homeScore > awayScore
      ? game.homeTeamId
      : homeScore < awayScore
        ? game.awayTeamId
        : null

  await GameModel.updateOne(
    { _id: gameId },
    {
      $set: {
        homeScore,
        awayScore,
        winnerTeamId,
        status,
      },
    }
  )

  return { winnerTeamId }
}

/**
 * Update game result by external ID
 */
export async function updateGameResultByExternalId(
  externalGameId: string,
  homeScore: number,
  awayScore: number,
  status: GameStatus = 'FINAL'
) {
  await connectDB()

  const game = await GameModel.findOne({ externalGameId })
  if (!game) {
    throw new Error('Game not found')
  }

  return updateGameResult(game._id.toString(), homeScore, awayScore, status)
}

/**
 * Get recent games for a team
 */
export async function getTeamGames(
  teamId: string,
  limit = 10
): Promise<Game[]> {
  await connectDB()

  return GameModel.find({
    $or: [{ homeTeamId: teamId }, { awayTeamId: teamId }],
  })
    .sort({ gameDate: -1 })
    .limit(limit)
    .lean()
}

/**
 * Get upcoming games
 */
export async function getUpcomingGames(
  sport?: Sport,
  limit = 20
): Promise<Game[]> {
  await connectDB()

  const query: {
    gameDate: { $gte: Date }
    status: { $in: GameStatus[] }
    sport?: Sport
  } = {
    gameDate: { $gte: new Date() },
    status: { $in: ['SCHEDULED', 'IN_PROGRESS'] },
  }

  if (sport) {
    query.sport = sport
  }

  return GameModel.find(query).sort({ gameDate: 1 }).limit(limit).lean()
}

// ============================================================================
// DIVIDEND PROCESSING
// ============================================================================

/**
 * Process dividends for a single game
 * This should be called after a game is marked as FINAL
 */
export async function processDividends(
  gameId: string
): Promise<DividendProcessResult> {
  await connectDB()

  const session = await mongoose.startSession()

  try {
    let result: DividendProcessResult = {
      success: true,
      recipients: 0,
      totalPaid: 0,
    }

    // Track team IDs for unlocking after transaction
    let homeTeamIdStr: string | undefined
    let awayTeamIdStr: string | undefined
    let homeTeamName: string | undefined
    let awayTeamName: string | undefined

    await session.withTransaction(async () => {
      // 1. Get game details
      const game = await GameModel.findById(gameId).session(session)

      if (!game) {
        throw new Error('Game not found')
      }

      // Store team info for later unlock
      homeTeamIdStr = game.homeTeamId.toString()
      awayTeamIdStr = game.awayTeamId.toString()
      homeTeamName = game.homeTeamName
      awayTeamName = game.awayTeamName

      if (game.status !== 'FINAL') {
        throw new Error('Game is not final yet')
      }

      if (game.dividendProcessed) {
        throw new Error('Dividends already processed for this game')
      }

      // Only pay dividends for regular season games (seasonType === 2)
      if (game.seasonType && game.seasonType !== 2) {
        console.log(
          `Game ${gameId}: Not a regular season game (seasonType: ${game.seasonType}), skipping dividends`
        )
        await GameModel.updateOne(
          { _id: gameId },
          {
            $set: {
              dividendProcessed: true,
              dividendProcessedAt: new Date(),
              dividendRecipients: 0,
              dividendTotalPaid: 0,
            },
          }
        ).session(session)
        result = {
          success: true,
          recipients: 0,
          totalPaid: 0,
          reason: 'not_regular_season',
        }
        return
      }

      // If no winner (tie game), skip dividend processing
      if (!game.winnerTeamId) {
        console.log(`Game ${gameId}: Tie game, skipping dividends`)
        await GameModel.updateOne(
          { _id: gameId },
          {
            $set: {
              dividendProcessed: true,
              dividendProcessedAt: new Date(),
              dividendRecipients: 0,
              dividendTotalPaid: 0,
            },
          }
        ).session(session)
        result = { success: true, recipients: 0, totalPaid: 0, reason: 'tie' }
        return
      }

      // 2. Find all users holding winning team shares
      const holdings = await HoldingModel.find({
        teamId: game.winnerTeamId,
      }).session(session)

      if (holdings.length === 0) {
        console.log(
          `Game ${gameId}: No holdings found for winning team, skipping dividends`
        )
        await GameModel.updateOne(
          { _id: gameId },
          {
            $set: {
              dividendProcessed: true,
              dividendProcessedAt: new Date(),
              dividendRecipients: 0,
              dividendTotalPaid: 0,
            },
          }
        ).session(session)
        result = {
          success: true,
          recipients: 0,
          totalPaid: 0,
          reason: 'no_holders',
        }
        return
      }

      const winningTeamName = game.homeTeamId.equals(game.winnerTeamId)
        ? game.homeTeamName
        : game.awayTeamName

      let totalPaid = 0
      let recipientCount = 0

      // 3. Process dividend for each holder
      for (const holding of holdings) {
        const dividendAmount = holding.quantity * game.dividendAmount

        // 3a. Get user and update balance
        const user = await UserModel.findOne({
          clerkId: holding.userId,
        }).session(session)

        if (!user) {
          console.warn(`User ${holding.userId} not found, skipping dividend`)
          continue
        }

        const newBalance = user.balance + dividendAmount

        await UserModel.updateOne(
          { clerkId: holding.userId },
          { $set: { balance: newBalance } }
        ).session(session)

        // 3b. Create transaction record
        await TransactionModel.create(
          [
            {
              userId: holding.userId,
              type: 'DIVIDEND' as TransactionType,
              teamId: game.winnerTeamId,
              teamName: winningTeamName,
              quantity: holding.quantity,
              pricePerShare: game.dividendAmount,
              amount: dividendAmount,
              balanceAfter: newBalance,
              fee: 0,
              description: `Dividend: ${game.homeTeamName} vs ${game.awayTeamName} (${game.homeScore}-${game.awayScore})`,
              status: 'COMPLETED',
            },
          ],
          { session }
        )

        // 3c. Create dividend record for dedicated tracking
        await DividendModel.create(
          [
            {
              userId: holding.userId,
              gameId: game._id,
              teamId: game.winnerTeamId,
              teamName: winningTeamName,
              sharesHeld: holding.quantity,
              dividendPerShare: game.dividendAmount,
              totalAmount: dividendAmount,
              gameDetails: {
                homeTeam: game.homeTeamName,
                awayTeam: game.awayTeamName,
                homeScore: game.homeScore || 0,
                awayScore: game.awayScore || 0,
                gameDate: game.gameDate,
                week: game.week,
                seasonYear: game.seasonYear,
              },
              processedAt: new Date(),
              status: 'COMPLETED',
            },
          ],
          { session }
        )

        totalPaid += dividendAmount
        recipientCount++
      }

      // 4. Mark game as processed
      await GameModel.updateOne(
        { _id: gameId },
        {
          $set: {
            dividendProcessed: true,
            dividendProcessedAt: new Date(),
            dividendRecipients: recipientCount,
            dividendTotalPaid: totalPaid,
          },
        }
      ).session(session)

      console.log(`✅ Processed dividends for game ${gameId}`)
      console.log(`   Winning team: ${winningTeamName}`)
      console.log(`   Recipients: ${recipientCount}`)
      console.log(`   Total paid: $${totalPaid.toFixed(2)}`)

      result = { success: true, recipients: recipientCount, totalPaid }
    })

    // 5. Unlock both teams now that dividends are processed
    if (homeTeamIdStr && awayTeamIdStr) {
      try {
        const { unlockTeams } = await import('@/lib/db/team-lock')
        await unlockTeams([homeTeamIdStr, awayTeamIdStr])
        console.log(`   Unlocked teams: ${homeTeamName}, ${awayTeamName}`)
      } catch (unlockError) {
        // Log error but don't fail the dividend processing
        console.error(
          `   Warning: Failed to unlock teams after dividend processing:`,
          unlockError
        )
      }
    }

    return result
  } catch (error) {
    console.error('Dividend processing failed:', error)
    throw error
  } finally {
    await session.endSession()
  }
}

/**
 * Process dividends for all unprocessed final games
 * This should be called by a cron job after games complete
 */
export async function processAllPendingDividends(): Promise<BatchDividendProcessResult> {
  await connectDB()

  // Find all final regular season games that haven't processed dividends
  // For NFL: seasonType: 2 = Regular Season, 3 = Playoffs (no dividends)
  // For NHL: seasonType: 2 = Regular Season (all pay dividends)
  // Legacy games without seasonType also qualify (backward compatibility)
  const games = await GameModel.find({
    status: 'FINAL',
    dividendProcessed: false,
    $or: [
      { seasonType: { $exists: false } }, // Legacy games without seasonType
      { seasonType: 2 }, // Regular season games (NFL/NHL)
    ],
  })

  if (games.length === 0) {
    console.log('No pending dividend games found')
    return { success: true, processed: 0, errors: 0, results: [] }
  }

  console.log(`Found ${games.length} games with pending dividends`)

  const results: DividendGameResult[] = []
  let successCount = 0
  let errorCount = 0

  for (const game of games) {
    try {
      const result = await processDividends(game._id.toString())
      results.push({ gameId: game._id, ...result })
      successCount++
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error'
      results.push({
        gameId: game._id,
        success: false,
        error: errorMessage,
      })
      errorCount++
      console.error(`Failed to process game ${game._id}:`, errorMessage)
    }
  }

  console.log(`✅ Dividend processing complete:`)
  console.log(`   Processed: ${successCount}/${games.length}`)
  console.log(`   Errors: ${errorCount}`)

  return {
    success: true,
    processed: successCount,
    errors: errorCount,
    results,
  }
}

// ============================================================================
// DIVIDEND QUERIES
// ============================================================================

/**
 * Get dividend history for a user
 */
export async function getUserDividends(
  userId: string,
  limit = 50,
  skip = 0
): Promise<Dividend[]> {
  await connectDB()

  return DividendModel.find({
    userId,
    status: 'COMPLETED',
  })
    .sort({ processedAt: -1 })
    .limit(limit)
    .skip(skip)
    .lean()
}

/**
 * Get total dividends earned by user
 */
export async function getUserTotalDividends(userId: string) {
  await connectDB()

  const result = await DividendModel.aggregate([
    {
      $match: {
        userId,
        status: 'COMPLETED',
      },
    },
    {
      $group: {
        _id: null,
        totalDividends: { $sum: '$totalAmount' },
        count: { $sum: 1 },
      },
    },
  ])

  if (result.length === 0) {
    return { totalDividends: 0, count: 0 }
  }

  return result[0]
}

/**
 * Get dividend history for a specific team
 */
export async function getTeamDividendHistory(
  teamId: string,
  limit = 50,
  skip = 0
): Promise<Dividend[]> {
  await connectDB()

  return DividendModel.find({
    teamId,
    status: 'COMPLETED',
  })
    .sort({ processedAt: -1 })
    .limit(limit)
    .skip(skip)
    .lean()
}

/**
 * Get dividend stats for a team
 */
export async function getTeamDividendStats(teamId: string) {
  await connectDB()

  const result = await DividendModel.aggregate([
    {
      $match: {
        teamId: new mongoose.Types.ObjectId(teamId),
        status: 'COMPLETED',
      },
    },
    {
      $group: {
        _id: null,
        totalDividendsPaid: { $sum: '$totalAmount' },
        totalPayments: { $sum: 1 },
        totalSharesPaid: { $sum: '$sharesHeld' },
      },
    },
  ])

  if (result.length === 0) {
    return {
      totalDividendsPaid: 0,
      totalPayments: 0,
      totalSharesPaid: 0,
      averageDividendPerPayment: 0,
    }
  }

  const stats = result[0]
  return {
    totalDividendsPaid: stats.totalDividendsPaid,
    totalPayments: stats.totalPayments,
    totalSharesPaid: stats.totalSharesPaid,
    averageDividendPerPayment:
      stats.totalPayments > 0
        ? stats.totalDividendsPaid / stats.totalPayments
        : 0,
  }
}

/**
 * Get all dividends for a specific game
 */
export async function getGameDividends(gameId: string): Promise<Dividend[]> {
  await connectDB()

  return DividendModel.find({
    gameId,
  })
    .sort({ processedAt: -1 })
    .lean()
}

/**
 * Get recent dividend payments across all users (for admin/analytics)
 */
export async function getRecentDividends(limit = 100): Promise<Dividend[]> {
  await connectDB()

  return DividendModel.find({
    status: 'COMPLETED',
  })
    .sort({ processedAt: -1 })
    .limit(limit)
    .lean()
}

/**
 * Get user's dividend history for a specific team
 */
export async function getUserTeamDividends(
  userId: string,
  teamId: string,
  limit = 50,
  skip = 0
): Promise<Dividend[]> {
  await connectDB()

  return DividendModel.find({
    userId,
    teamId,
    status: 'COMPLETED',
  })
    .sort({ processedAt: -1 })
    .limit(limit)
    .skip(skip)
    .lean()
}

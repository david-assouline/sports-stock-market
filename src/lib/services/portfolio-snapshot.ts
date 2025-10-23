import connectDB from '@/lib/db/mongoose'
import UserModel from '@/lib/db/models/User'
import HoldingModel from '@/lib/db/models/Holding'
import TeamModel from '@/lib/db/models/Team'
import TeamPricingModel from '@/lib/db/models/TeamPrices'
import PortfolioHistoryModel from '@/lib/db/models/PortfolioHistory'

// ============================================================================
// PORTFOLIO SNAPSHOT SERVICE
// Daily snapshots of user portfolio values for historical tracking
// ============================================================================

interface SnapshotResult {
  success: boolean
  userId: string
  error?: string
}

interface SnapshotAllResult {
  success: boolean
  totalUsers: number
  snapshotsCreated: number
  skipped: number
  errors: SnapshotResult[]
  rankedUsers?: number
  rankingDuration?: number
}

/**
 * Check if a snapshot already exists for a user on a given date
 */
async function snapshotExists(userId: string, date: Date): Promise<boolean> {
  const startOfDay = new Date(date)
  startOfDay.setHours(0, 0, 0, 0)

  const endOfDay = new Date(date)
  endOfDay.setHours(23, 59, 59, 999)

  const existing = await PortfolioHistoryModel.findOne({
    userId,
    snapshotAt: {
      $gte: startOfDay,
      $lte: endOfDay,
    },
  }).lean()

  return !!existing
}

/**
 * Create a portfolio snapshot for a single user
 * Calculates current portfolio value and saves to portfolio_history
 */
export async function createUserSnapshot(
  userId: string
): Promise<SnapshotResult> {
  try {
    await connectDB()

    // Check if snapshot already exists for today
    const today = new Date()
    const exists = await snapshotExists(userId, today)

    if (exists) {
      return {
        success: true,
        userId,
        error: 'Snapshot already exists for today',
      }
    }

    // Get user's cash balance and holdings in parallel
    const [user, holdings] = await Promise.all([
      UserModel.findOne({ clerkId: userId }).lean(),
      HoldingModel.find({ userId }).lean(),
    ])

    const cashBalance = user?.balance ?? 0

    // If no holdings, still create snapshot with cash balance only
    if (!holdings || holdings.length === 0) {
      // No unrealized gains if no holdings
      const unrealizedGainLoss = 0
      const unrealizedGainLossPercent = 0

      await PortfolioHistoryModel.create({
        userId,
        totalValue: cashBalance,
        cashBalance,
        holdingsValue: 0,
        unrealizedGainLoss,
        unrealizedGainLossPercent,
        breakdown: [],
        snapshotAt: today,
      })

      return { success: true, userId }
    }

    // Get team IDs and fetch team details + current prices
    const teamIds = holdings.map((h) => h.teamId)
    const [teams, teamPrices] = await Promise.all([
      TeamModel.find({ _id: { $in: teamIds } }).lean(),
      TeamPricingModel.find({ team_id: { $in: teamIds } }).lean(),
    ])

    // Create lookup maps
    const teamMap = new Map(teams.map((t) => [t._id!.toString(), t]))
    const priceMap = new Map(
      teamPrices.map((p) => [p.team_id.toString(), p.current_price])
    )

    // Calculate holdings value and build breakdown
    let holdingsValue = 0
    let totalCost = 0
    const breakdown = []

    for (const holding of holdings) {
      const teamIdStr = holding.teamId.toString()
      const currentPrice = priceMap.get(teamIdStr)
      const team = teamMap.get(teamIdStr)

      if (currentPrice !== undefined && team) {
        const marketValue = holding.quantity * currentPrice
        const gainLoss = marketValue - holding.totalCost

        holdingsValue += marketValue
        totalCost += holding.totalCost

        breakdown.push({
          teamId: holding.teamId,
          teamName: team.full_name,
          value: marketValue,
          gainLoss,
        })
      }
    }

    // Calculate total portfolio value
    const totalValue = cashBalance + holdingsValue

    // Calculate unrealized gain/loss (current value of holdings vs cost basis)
    const unrealizedGainLoss = holdingsValue - totalCost
    const unrealizedGainLossPercent =
      totalCost > 0 ? (unrealizedGainLoss / totalCost) * 100 : 0

    // Save snapshot
    await PortfolioHistoryModel.create({
      userId,
      totalValue,
      cashBalance,
      holdingsValue,
      unrealizedGainLoss,
      unrealizedGainLossPercent,
      breakdown,
      snapshotAt: today,
    })

    return { success: true, userId }
  } catch (error) {
    console.error(
      `[SNAPSHOT] Error creating snapshot for user ${userId}:`,
      error
    )
    return {
      success: false,
      userId,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Create portfolio snapshots for all users
 * Processes users in batches for scalability
 */
export async function snapshotAllUsers(
  batchSize: number = 100
): Promise<SnapshotAllResult> {
  try {
    await connectDB()

    // Get total user count
    const totalUsers = await UserModel.countDocuments()

    if (totalUsers === 0) {
      return {
        success: true,
        totalUsers: 0,
        snapshotsCreated: 0,
        skipped: 0,
        errors: [],
      }
    }

    let snapshotsCreated = 0
    let skipped = 0
    const errors: SnapshotResult[] = []
    let processedUsers = 0

    // Process users in batches
    while (processedUsers < totalUsers) {
      const users = await UserModel.find()
        .select('clerkId')
        .skip(processedUsers)
        .limit(batchSize)
        .lean()

      // Process each user in the batch
      for (const user of users) {
        const result = await createUserSnapshot(user.clerkId)

        if (result.success) {
          if (result.error?.includes('already exists')) {
            skipped++
          } else {
            snapshotsCreated++
          }
        } else {
          errors.push(result)
        }
      }

      processedUsers += users.length

      // Log progress
      console.log(
        `[SNAPSHOT] Processed ${processedUsers}/${totalUsers} users (${snapshotsCreated} created, ${skipped} skipped, ${errors.length} errors)`
      )
    }

    // Calculate rankings after all snapshots are created
    console.log('[SNAPSHOT] Calculating user rankings...')
    const { calculateAllRankings } = await import('./calculate-rankings')
    const rankingResult = await calculateAllRankings()

    if (rankingResult.success) {
      console.log(
        `[SNAPSHOT] Rankings calculated: ${rankingResult.totalRanked} users ranked in ${rankingResult.duration}ms`
      )
    } else {
      console.error(
        '[SNAPSHOT] Failed to calculate rankings:',
        rankingResult.error
      )
    }

    return {
      success: true,
      totalUsers,
      snapshotsCreated,
      skipped,
      errors,
      rankedUsers: rankingResult.totalRanked,
      rankingDuration: rankingResult.duration,
    }
  } catch (error) {
    console.error('[SNAPSHOT] Fatal error in snapshotAllUsers:', error)
    return {
      success: false,
      totalUsers: 0,
      snapshotsCreated: 0,
      skipped: 0,
      errors: [
        {
          success: false,
          userId: 'N/A',
          error: error instanceof Error ? error.message : 'Unknown error',
        },
      ],
    }
  }
}

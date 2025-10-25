import mongoose from 'mongoose'
import connectDB from '@/lib/db/mongoose'
import UserModel from '@/lib/db/models/User'
import HoldingModel from '@/lib/db/models/Holding'
import TransactionModel from '@/lib/db/models/Transaction'
import TeamModel from '@/lib/db/models/Team'
import TeamPricesModel from '@/lib/db/models/TeamPrices'
import type { Holding } from '@/lib/db/models/Holding'
import type { Transaction } from '@/lib/db/models/Transaction'

// ============================================================================
// TRADE REPOSITORY - Core trading logic with ACID transactions
// ============================================================================

export interface TradeResult {
  success: boolean
  error?: string
  transaction?: Transaction
  holding?: Holding
  balanceAfter?: number
}

/**
 * Get current price for a team from team_prices collection
 */
async function getCurrentTeamPrice(
  teamId: string
): Promise<{ price: number; sport: string; teamName: string }> {
  const teamPrice = await TeamPricesModel.findOne({
    team_id: teamId,
  }).lean()

  if (!teamPrice) {
    throw new Error('Team pricing data not found')
  }

  const team = await TeamModel.findById(teamId).lean()
  if (!team) {
    throw new Error('Team not found')
  }

  return {
    price: teamPrice.current_price,
    sport: team.sport,
    teamName: team.full_name,
  }
}

/**
 * Get user's current holding for a specific team
 */
export async function getUserHolding(
  clerkId: string,
  teamId: string
): Promise<Holding | null> {
  await connectDB()
  return HoldingModel.findOne({ userId: clerkId, teamId }).lean()
}

/**
 * Execute a BUY order
 * - Validates user has sufficient balance
 * - Creates/updates holding with new quantity and average cost
 * - Deducts balance from user
 * - Creates BUY transaction record
 * - All operations in ACID transaction
 */
export async function executeBuyOrder(
  clerkId: string,
  teamId: string,
  quantity: number
): Promise<TradeResult> {
  await connectDB()

  // Validation
  if (quantity < 1 || quantity > 100) {
    return {
      success: false,
      error: 'Quantity must be between 1 and 100 shares',
    }
  }

  if (!mongoose.Types.ObjectId.isValid(teamId)) {
    return {
      success: false,
      error: 'Invalid team ID',
    }
  }

  const session = await mongoose.startSession()

  try {
    let result: TradeResult = { success: false }

    await session.withTransaction(async () => {
      // Check if team is locked for trading
      const team = await TeamModel.findById(teamId).session(session)
      if (!team) {
        throw new Error('Team not found')
      }

      if (team.isLocked) {
        throw new Error(
          `Trading is currently locked for this team. ${team.lockReason || 'Game in progress or upcoming.'}`
        )
      }

      // Get current team price
      const { price, sport, teamName } = await getCurrentTeamPrice(teamId)
      const totalCost = price * quantity

      // Get user balance
      const user = await UserModel.findOne({ clerkId }).session(session)
      if (!user) {
        throw new Error('User not found')
      }

      // Check sufficient balance
      if (user.balance < totalCost) {
        throw new Error(
          `Insufficient funds. You need $${totalCost.toFixed(2)} but only have $${user.balance.toFixed(2)}`
        )
      }

      // Get or create holding
      const existingHolding = await HoldingModel.findOne({
        userId: clerkId,
        teamId,
      }).session(session)

      let holding: Holding

      if (existingHolding) {
        // Update existing holding - recalculate average cost
        const oldTotalCost = existingHolding.totalCost
        const newQuantity = existingHolding.quantity + quantity
        const newTotalCost = oldTotalCost + totalCost
        const newAverageCost = newTotalCost / newQuantity

        const updated = await HoldingModel.findOneAndUpdate(
          { userId: clerkId, teamId },
          {
            $set: {
              quantity: newQuantity,
              averageCost: newAverageCost,
              totalCost: newTotalCost,
            },
          },
          { new: true, session }
        ).lean()

        if (!updated) {
          throw new Error('Failed to update holding')
        }
        holding = updated
      } else {
        // Create new holding
        const newHolding = await HoldingModel.create(
          [
            {
              userId: clerkId,
              teamId: new mongoose.Types.ObjectId(teamId),
              sport,
              quantity,
              averageCost: price,
              totalCost,
            },
          ],
          { session }
        )
        if (!newHolding[0]) {
          throw new Error('Failed to create holding')
        }
        holding = newHolding[0].toObject()
      }

      // Deduct balance from user and update last trade timestamp
      const newBalance = user.balance - totalCost
      await UserModel.updateOne(
        { clerkId },
        { $set: { balance: newBalance, lastTradeAt: new Date() } }
      ).session(session)

      // Create transaction record
      const transaction = await TransactionModel.create(
        [
          {
            userId: clerkId,
            type: 'BUY',
            teamId: new mongoose.Types.ObjectId(teamId),
            quantity,
            pricePerShare: price,
            amount: -totalCost, // Negative = debit
            balanceAfter: newBalance,
            fee: 0,
            description: `Bought ${quantity} shares of ${teamName} at $${price.toFixed(2)}`,
            status: 'COMPLETED',
          },
        ],
        { session }
      )

      if (!transaction[0]) {
        throw new Error('Failed to create transaction')
      }

      result = {
        success: true,
        transaction: transaction[0].toObject(),
        holding,
        balanceAfter: newBalance,
      }
    })

    return result
  } catch (error) {
    console.error('[TRADE] Buy order failed:', error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : 'Transaction failed. Please try again.',
    }
  } finally {
    await session.endSession()
  }
}

/**
 * Execute a SELL order
 * - Validates user has sufficient shares
 * - Updates/deletes holding (delete if selling all shares)
 * - Credits balance to user
 * - Creates SELL transaction record
 * - All operations in ACID transaction
 */
export async function executeSellOrder(
  clerkId: string,
  teamId: string,
  quantity: number
): Promise<TradeResult> {
  await connectDB()

  // Validation
  if (quantity < 1 || quantity > 100) {
    return {
      success: false,
      error: 'Quantity must be between 1 and 100 shares',
    }
  }

  if (!mongoose.Types.ObjectId.isValid(teamId)) {
    return {
      success: false,
      error: 'Invalid team ID',
    }
  }

  const session = await mongoose.startSession()

  try {
    let result: TradeResult = { success: false }

    await session.withTransaction(async () => {
      // Check if team is locked for trading
      const team = await TeamModel.findById(teamId).session(session)
      if (!team) {
        throw new Error('Team not found')
      }

      if (team.isLocked) {
        throw new Error(
          `Trading is currently locked for this team. ${team.lockReason || 'Game in progress or upcoming.'}`
        )
      }

      // Get current team price
      const { price, teamName } = await getCurrentTeamPrice(teamId)
      const revenue = price * quantity

      // Get user
      const user = await UserModel.findOne({ clerkId }).session(session)
      if (!user) {
        throw new Error('User not found')
      }

      // Get holding
      const holding = await HoldingModel.findOne({
        userId: clerkId,
        teamId,
      }).session(session)

      if (!holding) {
        throw new Error("You don't own any shares of this team")
      }

      // Check sufficient shares
      if (holding.quantity < quantity) {
        throw new Error(
          `You only own ${holding.quantity} shares but tried to sell ${quantity}`
        )
      }

      // Update or delete holding
      const newQuantity = holding.quantity - quantity
      let updatedHolding: Holding | null = null

      if (newQuantity === 0) {
        // Sell all - delete holding
        await HoldingModel.deleteOne({ userId: clerkId, teamId }).session(
          session
        )
      } else {
        // Partial sell - update quantity and total cost
        const soldProportion = quantity / holding.quantity
        const newTotalCost = holding.totalCost * (1 - soldProportion)

        const updated = await HoldingModel.findOneAndUpdate(
          { userId: clerkId, teamId },
          {
            $set: {
              quantity: newQuantity,
              totalCost: newTotalCost,
              // averageCost stays the same
            },
          },
          { new: true, session }
        ).lean()

        if (!updated) {
          throw new Error('Failed to update holding')
        }
        updatedHolding = updated
      }

      // Credit balance to user and update last trade timestamp
      const newBalance = user.balance + revenue
      await UserModel.updateOne(
        { clerkId },
        { $set: { balance: newBalance, lastTradeAt: new Date() } }
      ).session(session)

      // Create transaction record
      const transaction = await TransactionModel.create(
        [
          {
            userId: clerkId,
            type: 'SELL',
            teamId: new mongoose.Types.ObjectId(teamId),
            quantity,
            pricePerShare: price,
            amount: revenue, // Positive = credit
            balanceAfter: newBalance,
            fee: 0,
            description: `Sold ${quantity} shares of ${teamName} at $${price.toFixed(2)}`,
            status: 'COMPLETED',
          },
        ],
        { session }
      )

      if (!transaction[0]) {
        throw new Error('Failed to create transaction')
      }

      result = {
        success: true,
        transaction: transaction[0].toObject(),
        holding: updatedHolding || undefined,
        balanceAfter: newBalance,
      }
    })

    return result
  } catch (error) {
    console.error('[TRADE] Sell order failed:', error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : 'Transaction failed. Please try again.',
    }
  } finally {
    await session.endSession()
  }
}

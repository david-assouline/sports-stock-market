'use server'

import { auth, currentUser } from '@clerk/nextjs/server'
import {
  executeBuyOrder,
  executeSellOrder,
  getUserHolding,
} from '@/lib/db/repositories/trade'
import { completeReferral } from '@/lib/db/repositories/referral'
import { sendBonusAwardedEmail } from '@/lib/email/resend'
import { getUserByClerkId } from '@/lib/db/repositories/user'

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Check if this is user's first trade and award referral bonus if applicable
 * Called after successful buy or sell transaction
 */
async function handleFirstTradeReferralBonus(userId: string): Promise<void> {
  try {
    // Attempt to complete referral (will fail gracefully if not applicable)
    const referralResult = await completeReferral(userId)

    if (referralResult.success && referralResult.bonusAwarded) {
      console.log('[REFERRAL] ✅ Bonus awarded:', {
        referredUser: userId,
        amount: referralResult.bonusAwarded,
      })

      // Get user details to send notification email
      const clerkUserPromise = currentUser()
      const referredUser = await getUserByClerkId(userId)

      if (referredUser && referredUser.referredBy) {
        // Get referrer details
        const referrer = await getUserByClerkId(referredUser.referredBy)
        const clerkUser = await clerkUserPromise

        if (referrer && clerkUser) {
          // Send notification email to referrer
          const referredUserName =
            clerkUser.username ||
            `${clerkUser.firstName || ''} ${clerkUser.lastName || ''}`.trim() ||
            referredUser.email

          await sendBonusAwardedEmail(
            referrer.email,
            referrer.username || 'there',
            referralResult.bonusAwarded,
            referredUserName
          ).catch((err) => {
            console.error('[REFERRAL] Failed to send bonus email:', err)
            // Don't throw - email failure shouldn't affect trade
          })
        }
      }
    }
  } catch (error) {
    console.error('[REFERRAL] Error handling first trade bonus:', error)
    // Don't throw - referral errors shouldn't affect trade
  }
}

// ============================================================================
// SERIALIZED TYPES
// ============================================================================

// Serialized types safe for client components
export interface SerializedHolding {
  id: string
  userId: string
  teamId: string
  sport: string
  quantity: number
  averageCost: number
  totalCost: number
  firstPurchasedAt: string
  lastUpdatedAt: string
}

export interface SerializedTransaction {
  id: string
  userId: string
  type: string
  teamId?: string
  quantity?: number
  pricePerShare?: number
  amount: number
  balanceAfter: number
  fee: number
  description?: string
  status: string
  createdAt: string
}

export interface SerializedTradeResult {
  success: boolean
  error?: string
  transaction?: SerializedTransaction
  holding?: SerializedHolding
  balanceAfter?: number
}

/**
 * Buy shares of a team
 * @param teamId - MongoDB ObjectId of the team
 * @param quantity - Number of shares to buy (1-100)
 */
export async function buyShares(
  teamId: string,
  quantity: number
): Promise<SerializedTradeResult> {
  try {
    // Get authenticated user
    const { userId } = await auth()

    if (!userId) {
      return {
        success: false,
        error: 'You must be signed in to trade',
      }
    }

    // Validate input
    if (!teamId) {
      return {
        success: false,
        error: 'Team ID is required',
      }
    }

    if (typeof quantity !== 'number' || isNaN(quantity)) {
      return {
        success: false,
        error: 'Invalid quantity',
      }
    }

    if (quantity < 1 || quantity > 100) {
      return {
        success: false,
        error: 'Quantity must be between 1 and 100 shares',
      }
    }

    // Execute buy order
    const result = await executeBuyOrder(userId, teamId, quantity)

    // If trade was successful, check for first trade referral bonus
    if (result.success) {
      // Run in background - don't wait for it
      handleFirstTradeReferralBonus(userId).catch((err) => {
        console.error('[TRADE_ACTIONS] First trade bonus check failed:', err)
      })
    }

    // Serialize the result for client components
    if (!result.success || !result.transaction || !result.holding) {
      return {
        success: result.success,
        error: result.error,
      }
    }

    const txn = result.transaction
    const holding = result.holding

    return {
      success: true,
      balanceAfter: result.balanceAfter,
      transaction: {
        id: '_id' in txn ? String(txn._id) : '',
        userId: txn.userId,
        type: txn.type,
        teamId: 'teamId' in txn && txn.teamId ? String(txn.teamId) : undefined,
        quantity: txn.quantity ?? undefined,
        pricePerShare: txn.pricePerShare ?? undefined,
        amount: txn.amount,
        balanceAfter: txn.balanceAfter,
        fee: txn.fee,
        description: txn.description ?? undefined,
        status: txn.status,
        createdAt: txn.createdAt
          ? new Date(txn.createdAt).toISOString()
          : new Date().toISOString(),
      },
      holding: {
        id: '_id' in holding ? String(holding._id) : '',
        userId: holding.userId,
        teamId: String(holding.teamId),
        sport: holding.sport,
        quantity: holding.quantity,
        averageCost: holding.averageCost,
        totalCost: holding.totalCost,
        firstPurchasedAt: holding.firstPurchasedAt
          ? new Date(holding.firstPurchasedAt).toISOString()
          : new Date().toISOString(),
        lastUpdatedAt: holding.lastUpdatedAt
          ? new Date(holding.lastUpdatedAt).toISOString()
          : new Date().toISOString(),
      },
    }
  } catch (error) {
    console.error('[TRADE_ACTIONS] Buy shares failed:', error)
    return {
      success: false,
      error: 'An unexpected error occurred. Please try again.',
    }
  }
}

/**
 * Sell shares of a team
 * @param teamId - MongoDB ObjectId of the team
 * @param quantity - Number of shares to sell (1-100)
 */
export async function sellShares(
  teamId: string,
  quantity: number
): Promise<SerializedTradeResult> {
  try {
    // Get authenticated user
    const { userId } = await auth()

    if (!userId) {
      return {
        success: false,
        error: 'You must be signed in to trade',
      }
    }

    // Validate input
    if (!teamId) {
      return {
        success: false,
        error: 'Team ID is required',
      }
    }

    if (typeof quantity !== 'number' || isNaN(quantity)) {
      return {
        success: false,
        error: 'Invalid quantity',
      }
    }

    if (quantity < 1 || quantity > 100) {
      return {
        success: false,
        error: 'Quantity must be between 1 and 100 shares',
      }
    }

    // Execute sell order
    const result = await executeSellOrder(userId, teamId, quantity)

    // If trade was successful, check for first trade referral bonus
    if (result.success) {
      // Run in background - don't wait for it
      handleFirstTradeReferralBonus(userId).catch((err) => {
        console.error('[TRADE_ACTIONS] First trade bonus check failed:', err)
      })
    }

    // Serialize the result for client components
    if (!result.success || !result.transaction) {
      return {
        success: result.success,
        error: result.error,
      }
    }

    const txn = result.transaction

    return {
      success: true,
      balanceAfter: result.balanceAfter,
      transaction: {
        id: '_id' in txn ? String(txn._id) : '',
        userId: txn.userId,
        type: txn.type,
        teamId: 'teamId' in txn && txn.teamId ? String(txn.teamId) : undefined,
        quantity: txn.quantity ?? undefined,
        pricePerShare: txn.pricePerShare ?? undefined,
        amount: txn.amount,
        balanceAfter: txn.balanceAfter,
        fee: txn.fee,
        description: txn.description ?? undefined,
        status: txn.status,
        createdAt: txn.createdAt
          ? new Date(txn.createdAt).toISOString()
          : new Date().toISOString(),
      },
      holding: result.holding
        ? {
            id: '_id' in result.holding ? String(result.holding._id) : '',
            userId: result.holding.userId,
            teamId: String(result.holding.teamId),
            sport: result.holding.sport,
            quantity: result.holding.quantity,
            averageCost: result.holding.averageCost,
            totalCost: result.holding.totalCost,
            firstPurchasedAt: result.holding.firstPurchasedAt
              ? new Date(result.holding.firstPurchasedAt).toISOString()
              : new Date().toISOString(),
            lastUpdatedAt: result.holding.lastUpdatedAt
              ? new Date(result.holding.lastUpdatedAt).toISOString()
              : new Date().toISOString(),
          }
        : undefined,
    }
  } catch (error) {
    console.error('[TRADE_ACTIONS] Sell shares failed:', error)
    return {
      success: false,
      error: 'An unexpected error occurred. Please try again.',
    }
  }
}

/**
 * Get user's current holding for a specific team
 * Returns serialized data safe for client components
 * @param teamId - MongoDB ObjectId of the team
 */
export async function getHoldingForTeam(
  teamId: string
): Promise<SerializedHolding | null> {
  try {
    // Get authenticated user
    const { userId } = await auth()

    if (!userId) {
      return null
    }

    if (!teamId) {
      return null
    }

    // Get holding
    const holding = await getUserHolding(userId, teamId)

    if (!holding) {
      return null
    }

    // Serialize to plain object safe for client components
    return {
      id: holding._id?.toString() ?? '',
      userId: holding.userId,
      teamId: holding.teamId.toString(),
      sport: holding.sport,
      quantity: holding.quantity,
      averageCost: holding.averageCost,
      totalCost: holding.totalCost,
      firstPurchasedAt:
        holding.firstPurchasedAt?.toISOString() ?? new Date().toISOString(),
      lastUpdatedAt:
        holding.lastUpdatedAt?.toISOString() ?? new Date().toISOString(),
    }
  } catch (error) {
    console.error('[TRADE_ACTIONS] Get holding failed:', error)
    return null
  }
}

/**
 * Get team lock status
 * Used by UI to disable trade buttons and show lock information
 * @param teamId - MongoDB ObjectId of the team
 */
export async function getTeamLockStatus(teamId: string): Promise<{
  isLocked: boolean
  lockReason?: string
  lockedUntil?: string
} | null> {
  try {
    if (!teamId) {
      return null
    }

    const { isTeamLocked } = await import('@/lib/db/team-lock')
    const lockStatus = await isTeamLocked(teamId)

    return {
      isLocked: lockStatus.locked,
      lockReason: lockStatus.reason,
      lockedUntil: lockStatus.gameDate?.toISOString(),
    }
  } catch (error) {
    console.error('[TRADE_ACTIONS] Get team lock status failed:', error)
    return null
  }
}

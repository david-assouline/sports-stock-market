'use server'

import { createClient } from '@/lib/supabase/server'
import {
  executeBuyOrder,
  executeSellOrder,
} from '@/lib/supabase/repositories/trade'
import { completeReferral } from '@/lib/supabase/repositories/referral'
import { getUserById } from '@/lib/supabase/repositories/user'
import { sendBonusAwardedEmail } from '@/lib/email/resend'
import type { Holding, Team } from '@/lib/supabase/types'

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
      console.log('[REFERRAL] Bonus awarded:', {
        referredUser: userId,
        amount: referralResult.bonusAwarded,
      })

      // Get user details to send notification email
      const referredUser = await getUserById(userId)

      if (referredUser && referredUser.referred_by) {
        // Get referrer details
        const referrer = await getUserById(referredUser.referred_by)

        if (referrer) {
          // Send notification email to referrer
          const referredUserName = referredUser.username || referredUser.email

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
 * @param teamId - UUID of the team
 * @param quantity - Number of shares to buy (1-100)
 */
export async function buyShares(
  teamId: string,
  quantity: number
): Promise<SerializedTradeResult> {
  try {
    const supabase = await createClient()

    // Get authenticated user
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser()

    if (!authUser) {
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
    const result = await executeBuyOrder(authUser.id, teamId, quantity)

    // If trade was successful, check for first trade referral bonus
    if (result.success) {
      // Run in background - don't wait for it
      handleFirstTradeReferralBonus(authUser.id).catch((err) => {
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
        id: txn.id,
        userId: txn.user_id,
        type: txn.type,
        teamId: txn.team_id || undefined,
        quantity: txn.quantity ?? undefined,
        pricePerShare: txn.price_per_share ?? undefined,
        amount: txn.amount,
        balanceAfter: txn.balance_after,
        fee: txn.fee,
        description: txn.description ?? undefined,
        status: txn.status,
        createdAt: txn.created_at,
      },
      holding: {
        id: holding.id,
        userId: holding.user_id,
        teamId: holding.team_id,
        sport: holding.sport,
        quantity: holding.quantity,
        averageCost: holding.average_cost,
        totalCost: holding.total_cost,
        firstPurchasedAt: holding.first_purchased_at,
        lastUpdatedAt: holding.last_updated_at,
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
 * @param teamId - UUID of the team
 * @param quantity - Number of shares to sell (1-100)
 */
export async function sellShares(
  teamId: string,
  quantity: number
): Promise<SerializedTradeResult> {
  try {
    const supabase = await createClient()

    // Get authenticated user
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser()

    if (!authUser) {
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
    const result = await executeSellOrder(authUser.id, teamId, quantity)

    // If trade was successful, check for first trade referral bonus
    if (result.success) {
      // Run in background - don't wait for it
      handleFirstTradeReferralBonus(authUser.id).catch((err) => {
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
        id: txn.id,
        userId: txn.user_id,
        type: txn.type,
        teamId: txn.team_id || undefined,
        quantity: txn.quantity ?? undefined,
        pricePerShare: txn.price_per_share ?? undefined,
        amount: txn.amount,
        balanceAfter: txn.balance_after,
        fee: txn.fee,
        description: txn.description ?? undefined,
        status: txn.status,
        createdAt: txn.created_at,
      },
      holding: result.holding
        ? {
            id: result.holding.id,
            userId: result.holding.user_id,
            teamId: result.holding.team_id,
            sport: result.holding.sport,
            quantity: result.holding.quantity,
            averageCost: result.holding.average_cost,
            totalCost: result.holding.total_cost,
            firstPurchasedAt: result.holding.first_purchased_at,
            lastUpdatedAt: result.holding.last_updated_at,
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
 * @param teamId - UUID of the team
 */
export async function getHoldingForTeam(
  teamId: string
): Promise<SerializedHolding | null> {
  try {
    const supabase = await createClient()

    // Get authenticated user
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser()

    if (!authUser) {
      return null
    }

    if (!teamId) {
      return null
    }

    // Get holding
    const { data: holdingData } = await supabase
      .from('holdings')
      .select('*')
      .eq('user_id', authUser.id)
      .eq('team_id', teamId)
      .single()

    const holding = holdingData as Holding | null

    if (!holding) {
      return null
    }

    // Serialize to plain object safe for client components
    return {
      id: holding.id,
      userId: holding.user_id,
      teamId: holding.team_id,
      sport: holding.sport,
      quantity: holding.quantity,
      averageCost: holding.average_cost,
      totalCost: holding.total_cost,
      firstPurchasedAt: holding.first_purchased_at,
      lastUpdatedAt: holding.last_updated_at,
    }
  } catch (error) {
    console.error('[TRADE_ACTIONS] Get holding failed:', error)
    return null
  }
}

/**
 * Get team lock status
 * Used by UI to disable trade buttons and show lock information
 * @param teamId - UUID of the team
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

    const supabase = await createClient()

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
      return null
    }

    return {
      isLocked: team.is_locked,
      lockReason: team.lock_reason || undefined,
      lockedUntil: team.locked_until || undefined,
    }
  } catch (error) {
    console.error('[TRADE_ACTIONS] Get team lock status failed:', error)
    return null
  }
}

import { createClient } from '@/lib/supabase/server'
import { isSportActive } from '@/lib/config/sports'
import type { Holding, Sport, Transaction } from '@/lib/supabase/types'

export interface TradeResult {
  success: boolean
  error?: string
  transaction?: Transaction
  holding?: Holding
  balanceAfter?: number
}

/**
 * Get current price for a team from team_prices table
 */
async function getCurrentTeamPrice(
  teamId: string
): Promise<{ price: number; sport: string; teamName: string } | null> {
  const supabase = await createClient()

  const [priceResult, teamResult] = await Promise.all([
    supabase
      .from('team_prices')
      .select('current_price')
      .eq('team_id', teamId)
      .single(),
    supabase.from('teams').select('sport, full_name').eq('id', teamId).single(),
  ])

  if (priceResult.error || teamResult.error) {
    return null
  }

  return {
    price: priceResult.data.current_price,
    sport: teamResult.data.sport,
    teamName: teamResult.data.full_name,
  }
}

/**
 * Execute a BUY order using Supabase transaction (via RPC or sequential operations)
 * - Validates user has sufficient balance
 * - Creates/updates holding with new quantity and average cost
 * - Deducts balance from user
 * - Creates BUY transaction record
 */
export async function executeBuyOrder(
  userId: string,
  teamId: string,
  quantity: number
): Promise<TradeResult> {
  // Validation
  if (quantity < 1 || quantity > 500) {
    return {
      success: false,
      error: 'Quantity must be between 1 and 100 shares',
    }
  }

  const supabase = await createClient()

  try {
    // Check if team is locked for trading
    const { data: team, error: teamError } = await supabase
      .from('teams')
      .select('is_locked, lock_reason')
      .eq('id', teamId)
      .single()

    if (teamError || !team) {
      return { success: false, error: 'Team not found' }
    }

    if (team.is_locked) {
      return {
        success: false,
        error: `Trading is currently locked for this team. ${team.lock_reason || 'Game in progress or upcoming.'}`,
      }
    }

    // Get current team price
    const priceData = await getCurrentTeamPrice(teamId)
    if (!priceData) {
      return { success: false, error: 'Team pricing data not found' }
    }

    const { price, sport, teamName } = priceData

    // Block buys into an off-season sport. Team pages stay reachable when a
    // sport is switched off, and its prices stop being refreshed, so without
    // this a user can buy at a stale price that no longer means anything.
    // Sells are deliberately NOT gated — holders must always be able to exit.
    if (!isSportActive(sport as Sport)) {
      return {
        success: false,
        error: `${sport} is between seasons. Trading reopens when the new season is priced.`,
      }
    }

    const totalCost = price * quantity

    // Get user balance
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('balance')
      .eq('id', userId)
      .single()

    if (userError || !user) {
      return { success: false, error: 'User not found' }
    }

    // Check sufficient balance
    if (user.balance < totalCost) {
      return {
        success: false,
        error: `Insufficient funds. You need $${totalCost.toFixed(2)} but only have $${user.balance.toFixed(2)}`,
      }
    }

    // Get or create holding
    const { data: existingHoldingData } = await supabase
      .from('holdings')
      .select('*')
      .eq('user_id', userId)
      .eq('team_id', teamId)
      .single()

    const existingHolding = existingHoldingData as Holding | null
    let holding: Holding

    if (existingHolding) {
      // Update existing holding - recalculate average cost
      const oldTotalCost = existingHolding.total_cost
      const newQuantity = existingHolding.quantity + quantity
      const newTotalCost = oldTotalCost + totalCost
      const newAverageCost = newTotalCost / newQuantity

      const { data: updated, error: updateError } = await supabase
        .from('holdings')
        .update({
          quantity: newQuantity,
          average_cost: newAverageCost,
          total_cost: newTotalCost,
          last_updated_at: new Date().toISOString(),
        })
        .eq('user_id', userId)
        .eq('team_id', teamId)
        .select()
        .single()

      if (updateError || !updated) {
        return { success: false, error: 'Failed to update holding' }
      }
      holding = updated as Holding
    } else {
      // Create new holding
      const { data: newHolding, error: createError } = await supabase
        .from('holdings')
        .insert({
          user_id: userId,
          team_id: teamId,
          sport: sport as 'NFL' | 'NBA' | 'NHL' | 'MLB',
          quantity,
          average_cost: price,
          total_cost: totalCost,
        })
        .select()
        .single()

      if (createError || !newHolding) {
        return { success: false, error: 'Failed to create holding' }
      }
      holding = newHolding as Holding
    }

    // Deduct balance from user and update last trade timestamp
    const newBalance = user.balance - totalCost
    const { error: balanceError } = await supabase
      .from('users')
      .update({
        balance: newBalance,
        last_trade_at: new Date().toISOString(),
      })
      .eq('id', userId)

    if (balanceError) {
      return { success: false, error: 'Failed to update balance' }
    }

    // Create transaction record
    const { data: transaction, error: txnError } = await supabase
      .from('transactions')
      .insert({
        user_id: userId,
        type: 'BUY',
        team_id: teamId,
        quantity,
        price_per_share: price,
        amount: -totalCost, // Negative = debit
        balance_after: newBalance,
        fee: 0,
        description: `Bought ${quantity} shares of ${teamName} at $${price.toFixed(2)}`,
        status: 'COMPLETED',
      })
      .select()
      .single()

    if (txnError || !transaction) {
      return { success: false, error: 'Failed to create transaction' }
    }

    return {
      success: true,
      transaction: transaction as Transaction,
      holding,
      balanceAfter: newBalance,
    }
  } catch (error) {
    console.error('[TRADE] Buy order failed:', error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : 'Transaction failed. Please try again.',
    }
  }
}

/**
 * Execute a SELL order
 * - Validates user has sufficient shares
 * - Updates/deletes holding (delete if selling all shares)
 * - Credits balance to user
 * - Creates SELL transaction record
 */
export async function executeSellOrder(
  userId: string,
  teamId: string,
  quantity: number
): Promise<TradeResult> {
  // Validation
  if (quantity < 1 || quantity > 500) {
    return {
      success: false,
      error: 'Quantity must be between 1 and 100 shares',
    }
  }

  const supabase = await createClient()

  try {
    // Check if team is locked for trading
    const { data: team, error: teamError } = await supabase
      .from('teams')
      .select('is_locked, lock_reason')
      .eq('id', teamId)
      .single()

    if (teamError || !team) {
      return { success: false, error: 'Team not found' }
    }

    if (team.is_locked) {
      return {
        success: false,
        error: `Trading is currently locked for this team. ${team.lock_reason || 'Game in progress or upcoming.'}`,
      }
    }

    // Get current team price
    const priceData = await getCurrentTeamPrice(teamId)
    if (!priceData) {
      return { success: false, error: 'Team pricing data not found' }
    }

    const { price, teamName } = priceData
    const revenue = price * quantity

    // Get user
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('balance')
      .eq('id', userId)
      .single()

    if (userError || !user) {
      return { success: false, error: 'User not found' }
    }

    // Get holding
    const { data: holdingData, error: holdingError } = await supabase
      .from('holdings')
      .select('*')
      .eq('user_id', userId)
      .eq('team_id', teamId)
      .single()

    if (holdingError || !holdingData) {
      return { success: false, error: "You don't own any shares of this team" }
    }

    const holding = holdingData as Holding

    // Check sufficient shares
    if (holding.quantity < quantity) {
      return {
        success: false,
        error: `You only own ${holding.quantity} shares but tried to sell ${quantity}`,
      }
    }

    // Update or delete holding
    const newQuantity = holding.quantity - quantity
    let updatedHolding: Holding | null = null

    if (newQuantity === 0) {
      // Sell all - delete holding
      const { error: deleteError } = await supabase
        .from('holdings')
        .delete()
        .eq('user_id', userId)
        .eq('team_id', teamId)

      if (deleteError) {
        return { success: false, error: 'Failed to delete holding' }
      }
    } else {
      // Partial sell - update quantity and total cost
      const soldProportion = quantity / holding.quantity
      const newTotalCost = holding.total_cost * (1 - soldProportion)

      const { data: updated, error: updateError } = await supabase
        .from('holdings')
        .update({
          quantity: newQuantity,
          total_cost: newTotalCost,
          last_updated_at: new Date().toISOString(),
        })
        .eq('user_id', userId)
        .eq('team_id', teamId)
        .select()
        .single()

      if (updateError || !updated) {
        return { success: false, error: 'Failed to update holding' }
      }
      updatedHolding = updated as Holding
    }

    // Credit balance to user and update last trade timestamp
    const newBalance = user.balance + revenue
    const { error: balanceError } = await supabase
      .from('users')
      .update({
        balance: newBalance,
        last_trade_at: new Date().toISOString(),
      })
      .eq('id', userId)

    if (balanceError) {
      return { success: false, error: 'Failed to update balance' }
    }

    // Create transaction record
    const { data: transaction, error: txnError } = await supabase
      .from('transactions')
      .insert({
        user_id: userId,
        type: 'SELL',
        team_id: teamId,
        quantity,
        price_per_share: price,
        amount: revenue, // Positive = credit
        balance_after: newBalance,
        fee: 0,
        description: `Sold ${quantity} shares of ${teamName} at $${price.toFixed(2)}`,
        status: 'COMPLETED',
      })
      .select()
      .single()

    if (txnError || !transaction) {
      return { success: false, error: 'Failed to create transaction' }
    }

    return {
      success: true,
      transaction: transaction as Transaction,
      holding: updatedHolding || undefined,
      balanceAfter: newBalance,
    }
  } catch (error) {
    console.error('[TRADE] Sell order failed:', error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : 'Transaction failed. Please try again.',
    }
  }
}

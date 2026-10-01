import { createClient } from '@/lib/supabase/server'
import type { Holding, Transaction } from '@/lib/supabase/types'

export interface TradeResult {
  success: boolean
  error?: string
  transaction?: Transaction
  holding?: Holding
  balanceAfter?: number
}

interface TradeRpcResult {
  transaction_id: string
  balance_after: number
  holding_quantity: number
}

/**
 * Trades run entirely inside the database (execute_buy / execute_sell, see
 * migration 20261001050527_create_trade_functions). They validate locks,
 * off-season sports, balance and shares, and write the holding, balance and
 * transaction atomically. Users can no longer write those tables directly.
 */
async function executeTrade(
  rpc: 'execute_buy' | 'execute_sell',
  userId: string,
  teamId: string,
  quantity: number
): Promise<TradeResult> {
  const supabase = await createClient()

  try {
    const { data, error } = await supabase.rpc(rpc, {
      p_team_id: teamId,
      p_quantity: quantity,
    })

    if (error || !data) {
      return {
        success: false,
        error: error?.message ?? 'Trade failed. Please try again.',
      }
    }

    const result = data as unknown as TradeRpcResult

    const [{ data: transaction }, { data: holding }] = await Promise.all([
      supabase
        .from('transactions')
        .select('*')
        .eq('id', result.transaction_id)
        .single(),
      result.holding_quantity > 0
        ? supabase
            .from('holdings')
            .select('*')
            .eq('user_id', userId)
            .eq('team_id', teamId)
            .single()
        : Promise.resolve({ data: null }),
    ])

    return {
      success: true,
      transaction: (transaction as Transaction | null) ?? undefined,
      holding: (holding as Holding | null) ?? undefined,
      balanceAfter: Number(result.balance_after),
    }
  } catch (error) {
    console.error(`[TRADE] ${rpc} failed:`, error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : 'Trade failed. Please try again.',
    }
  }
}

export function executeBuyOrder(
  userId: string,
  teamId: string,
  quantity: number
): Promise<TradeResult> {
  return executeTrade('execute_buy', userId, teamId, quantity)
}

export function executeSellOrder(
  userId: string,
  teamId: string,
  quantity: number
): Promise<TradeResult> {
  return executeTrade('execute_sell', userId, teamId, quantity)
}

/**
 * SEASON PAYOUT SERVICE
 *
 * Processes end-of-season payouts for a sport:
 *   - Credits $payoutPerShare to every holder of the champion team
 *   - Creates a SEASON_PAYOUT transaction for every user with holdings in
 *     that sport (non-winners get amount=0 as an audit trail entry)
 *   - Deletes ALL holdings for the sport across all users
 *   - Records the run in season_payouts (UNIQUE on sport+year prevents doubles)
 */

import { createClient } from '@supabase/supabase-js'
import type { Sport, SeasonPayoutStatus } from '@/lib/supabase/types'
import { formatDuration } from '@/lib/cron-utils'

export interface SeasonPayoutOptions {
  sport: Sport
  championTeamId: string
  seasonYear: number
  payoutPerShare?: number
  triggeredBy?: string
}

export interface SeasonPayoutResult {
  payoutId: string
  sport: Sport
  seasonYear: number
  championTeamId: string
  payoutPerShare: number
  totalUsersAffected: number
  totalWinnerUsers: number
  totalAmountPaid: number
  errors: string[]
  status: SeasonPayoutStatus
  duration: string
}

export async function runSeasonPayout(
  options: SeasonPayoutOptions
): Promise<SeasonPayoutResult> {
  const startTime = Date.now()
  const {
    sport,
    championTeamId,
    seasonYear,
    payoutPerShare = 100,
    triggeredBy,
  } = options

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Supabase configuration not found')
  }

  // Service role client bypasses RLS — required for cross-user operations
  const supabase = createClient(supabaseUrl, supabaseServiceKey)

  // ─── Idempotency check ────────────────────────────────────────────────────
  const { data: existing } = await supabase
    .from('season_payouts')
    .select('id, status')
    .eq('sport', sport)
    .eq('season_year', seasonYear)
    .maybeSingle()

  if (existing) {
    if (existing.status === 'COMPLETED') {
      throw new Error(
        `Season payout for ${sport} ${seasonYear} has already been completed (id: ${existing.id})`
      )
    }
    if (existing.status === 'PENDING') {
      throw new Error(
        `Season payout for ${sport} ${seasonYear} is already in progress (status=PENDING, id: ${existing.id}). Resolve manually or delete the pending row to retry.`
      )
    }
    // FAILED row — safe to re-run; delete the old record first
    await supabase.from('season_payouts').delete().eq('id', existing.id)
  }

  // ─── Create the tracking row (PENDING) ───────────────────────────────────
  const { data: payoutRow, error: insertPayoutError } = await supabase
    .from('season_payouts')
    .insert({
      sport,
      season_year: seasonYear,
      champion_team_id: championTeamId,
      payout_per_share: payoutPerShare,
      status: 'PENDING' as SeasonPayoutStatus,
      triggered_by: triggeredBy ?? null,
    })
    .select('id')
    .single()

  if (insertPayoutError || !payoutRow) {
    throw new Error(
      `Failed to create season_payouts record: ${insertPayoutError?.message}`
    )
  }

  const payoutId = payoutRow.id
  const errors: string[] = []

  try {
    // ─── Fetch champion team name ───────────────────────────────────────────
    const { data: championTeam, error: teamError } = await supabase
      .from('teams')
      .select('full_name')
      .eq('id', championTeamId)
      .single()

    if (teamError || !championTeam) {
      throw new Error(
        `Champion team not found (id: ${championTeamId}): ${teamError?.message}`
      )
    }

    const championName = championTeam.full_name

    // ─── Fetch all holdings for this sport ─────────────────────────────────
    const { data: allHoldings, error: holdingsError } = await supabase
      .from('holdings')
      .select('id, user_id, team_id, quantity')
      .eq('sport', sport)

    if (holdingsError) {
      throw new Error(`Failed to fetch holdings: ${holdingsError.message}`)
    }

    if (!allHoldings || allHoldings.length === 0) {
      // No holdings — mark completed with zero stats
      await supabase
        .from('season_payouts')
        .update({
          status: 'COMPLETED' as SeasonPayoutStatus,
          total_users_affected: 0,
          total_winner_users: 0,
          total_amount_paid: 0,
          completed_at: new Date().toISOString(),
        })
        .eq('id', payoutId)

      return {
        payoutId,
        sport,
        seasonYear,
        championTeamId,
        payoutPerShare,
        totalUsersAffected: 0,
        totalWinnerUsers: 0,
        totalAmountPaid: 0,
        errors: [],
        status: 'COMPLETED',
        duration: formatDuration(startTime),
      }
    }

    // ─── Group holdings by user ─────────────────────────────────────────────
    type HoldingRow = {
      id: string
      user_id: string
      team_id: string
      quantity: number
    }
    const holdingsByUser = new Map<string, HoldingRow[]>()

    for (const h of allHoldings as HoldingRow[]) {
      const existing = holdingsByUser.get(h.user_id) ?? []
      existing.push(h)
      holdingsByUser.set(h.user_id, existing)
    }

    const affectedUserIds = Array.from(holdingsByUser.keys())

    // ─── Fetch current balances for affected users ──────────────────────────
    const { data: usersData, error: usersError } = await supabase
      .from('users')
      .select('id, balance')
      .in('id', affectedUserIds)

    if (usersError) {
      throw new Error(`Failed to fetch user balances: ${usersError.message}`)
    }

    const balanceMap = new Map<string, number>(
      (usersData ?? []).map((u) => [u.id, u.balance as number])
    )

    // ─── Process each user ──────────────────────────────────────────────────
    let totalWinnerUsers = 0
    let totalAmountPaid = 0

    for (const [userId, userHoldings] of holdingsByUser) {
      try {
        const championHolding = userHoldings.find(
          (h) => h.team_id === championTeamId
        )
        const isWinner = !!championHolding
        const winnerShares = championHolding?.quantity ?? 0
        const payoutAmount = winnerShares * payoutPerShare

        const currentBalance = balanceMap.get(userId) ?? 0
        const newBalance = currentBalance + payoutAmount

        const totalShares = userHoldings.reduce((sum, h) => sum + h.quantity, 0)

        const description = isWinner
          ? `${sport} Season payout: ${winnerShares} × $${payoutPerShare.toFixed(2)} = $${payoutAmount.toFixed(2)} (Champion: ${championName})`
          : `${sport} Season ended. ${totalShares} share${totalShares !== 1 ? 's' : ''} retired. Champion: ${championName}.`

        // Update balance
        const { error: balanceError } = await supabase
          .from('users')
          .update({ balance: newBalance })
          .eq('id', userId)

        if (balanceError) {
          errors.push(
            `Failed to update balance for user ${userId}: ${balanceError.message}`
          )
          continue
        }

        // Create SEASON_PAYOUT transaction
        const { error: txError } = await supabase.from('transactions').insert({
          user_id: userId,
          type: 'SEASON_PAYOUT',
          team_id: championTeamId,
          quantity: totalShares,
          price_per_share: isWinner ? payoutPerShare : 0,
          amount: payoutAmount,
          balance_after: newBalance,
          fee: 0,
          description,
          status: 'COMPLETED',
        })

        if (txError) {
          errors.push(
            `Failed to create transaction for user ${userId}: ${txError.message}`
          )
          continue
        }

        if (isWinner) {
          totalWinnerUsers++
          totalAmountPaid += payoutAmount
        }
      } catch (err) {
        errors.push(
          `Error processing user ${userId}: ${err instanceof Error ? err.message : 'Unknown'}`
        )
      }
    }

    // ─── Delete ALL holdings for this sport ────────────────────────────────
    // Done after transactions so evidence of ownership is preserved in the
    // ledger even if a user-level error occurred.
    const { error: deleteError } = await supabase
      .from('holdings')
      .delete()
      .eq('sport', sport)

    if (deleteError) {
      errors.push(`Failed to delete holdings: ${deleteError.message}`)
    }

    // ─── Update the season_payouts record ──────────────────────────────────
    const finalStatus: SeasonPayoutStatus =
      errors.length > 0 ? 'FAILED' : 'COMPLETED'

    await supabase
      .from('season_payouts')
      .update({
        status: finalStatus,
        total_users_affected: affectedUserIds.length,
        total_winner_users: totalWinnerUsers,
        total_amount_paid: totalAmountPaid,
        completed_at: new Date().toISOString(),
        error_message: errors.length > 0 ? errors.slice(0, 5).join('\n') : null,
      })
      .eq('id', payoutId)

    return {
      payoutId,
      sport,
      seasonYear,
      championTeamId,
      payoutPerShare,
      totalUsersAffected: affectedUserIds.length,
      totalWinnerUsers,
      totalAmountPaid,
      errors,
      status: finalStatus,
      duration: formatDuration(startTime),
    }
  } catch (err) {
    // Top-level failure — mark the payout record as FAILED
    const message = err instanceof Error ? err.message : 'Unknown error'
    await supabase
      .from('season_payouts')
      .update({
        status: 'FAILED' as SeasonPayoutStatus,
        error_message: message,
        completed_at: new Date().toISOString(),
      })
      .eq('id', payoutId)

    throw err
  }
}

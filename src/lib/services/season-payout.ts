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

import { formatCoinsText } from '@sporty/brand'

import { createClient } from '@supabase/supabase-js'
import type { Sport, SeasonPayoutStatus } from '@/lib/supabase/types'
import { formatDuration } from '@/lib/cron-utils'

export interface SeasonPayoutOptions {
  sport: Sport
  championTeamId: string
  seasonYear: number
  payoutPerShare?: number
  triggeredBy?: string
  /**
   * ISO timestamp. When set, only holdings first purchased at or before this
   * moment are settled and retired; anything bought later is left untouched.
   *
   * Used when a payout is run late: positions opened after the championship
   * belong to the following season and must not be swept up by it. Omit for
   * a payout run on time, which settles every holding in the sport.
   */
  purchasedBefore?: string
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
    purchasedBefore,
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
    // ─── Fetch all team names for this sport (for transaction descriptions) ──
    const { data: teamsData, error: teamsError } = await supabase
      .from('teams')
      .select('id, full_name')
      .eq('sport', sport)

    if (teamsError) {
      throw new Error(`Failed to fetch teams: ${teamsError.message}`)
    }

    const teamNameMap = new Map<string, string>(
      (teamsData ?? []).map((t) => [t.id, t.full_name])
    )

    const championName = teamNameMap.get(championTeamId)
    if (!championName) {
      throw new Error(
        `Champion team not found in sport ${sport} (id: ${championTeamId})`
      )
    }

    // ─── Fetch the holdings this payout settles ────────────────────────────
    // With purchasedBefore set, positions opened after the championship are
    // excluded — they belong to the next season (see SeasonPayoutOptions).
    //
    // Paginated deliberately: PostgREST caps a single response at 1000 rows,
    // and the delete below is NOT capped. Fetching one page would retire the
    // overflow without paying or recording it.
    const PAGE_SIZE = 1000
    const allHoldings: Array<{
      id: string
      user_id: string
      team_id: string
      quantity: number
    }> = []

    for (let offset = 0; ; offset += PAGE_SIZE) {
      const page = supabase
        .from('holdings')
        .select('id, user_id, team_id, quantity')
        .eq('sport', sport)
        .order('id', { ascending: true })
        .range(offset, offset + PAGE_SIZE - 1)

      if (purchasedBefore) {
        page.lte('first_purchased_at', purchasedBefore)
      }

      const { data: rows, error: holdingsError } = await page

      if (holdingsError) {
        throw new Error(`Failed to fetch holdings: ${holdingsError.message}`)
      }

      allHoldings.push(...(rows ?? []))

      if (!rows || rows.length < PAGE_SIZE) break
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

    // ─── Process each user ──────────────────────────────────────────────────
    let totalWinnerUsers = 0
    let totalAmountPaid = 0

    for (const [userId, userHoldings] of holdingsByUser) {
      try {
        // Fetch balance individually — mirrors portfolio-snapshot.ts pattern
        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('balance')
          .eq('id', userId)
          .single()

        if (userError || !userData) {
          errors.push(
            `Failed to fetch balance for user ${userId}: ${userError?.message}`
          )
          continue
        }

        // Calculate total payout for this user (only champion shares pay out)
        const championHolding = userHoldings.find(
          (h) => h.team_id === championTeamId
        )
        const winnerShares = championHolding?.quantity ?? 0
        const totalPayout = winnerShares * payoutPerShare

        let runningBalance = userData.balance as number
        runningBalance += totalPayout

        // Update balance first (one update covers the full payout)
        const { error: balanceError } = await supabase
          .from('users')
          .update({ balance: runningBalance })
          .eq('id', userId)

        if (balanceError) {
          errors.push(
            `Failed to update balance for user ${userId}: ${balanceError.message}`
          )
          continue
        }

        // Create one transaction per holding:
        //   champion team → CHAMPIONSHIP at $payoutPerShare/share
        //   other teams   → SELL at 0 SC/share (season ended, shares retired)
        let hadTxError = false
        for (const holding of userHoldings) {
          const isChampion = holding.team_id === championTeamId
          const type = isChampion ? 'CHAMPIONSHIP' : 'EXPIRY'
          const pricePerShare = isChampion ? payoutPerShare : 0
          const amount = holding.quantity * pricePerShare
          const teamName = teamNameMap.get(holding.team_id) ?? 'Unknown'

          const description = isChampion
            ? `${sport} championship payout: ${holding.quantity} × ${formatCoinsText(payoutPerShare)} = ${formatCoinsText(amount, { decimals: 2 })}`
            : `${sport} Season ended. ${holding.quantity} ${teamName} share${holding.quantity !== 1 ? 's' : ''} retired. Champion: ${championName}.`

          const { error: txError } = await supabase
            .from('transactions')
            .insert({
              user_id: userId,
              type,
              team_id: holding.team_id,
              quantity: holding.quantity,
              price_per_share: pricePerShare,
              amount,
              balance_after: runningBalance,
              fee: 0,
              description,
              status: 'COMPLETED',
            })

          if (txError) {
            errors.push(
              `Failed to create transaction for user ${userId} / team ${holding.team_id}: ${txError.message}`
            )
            hadTxError = true
          }
        }

        if (!hadTxError && championHolding) {
          totalWinnerUsers++
          totalAmountPaid += totalPayout
        }
      } catch (err) {
        errors.push(
          `Error processing user ${userId}: ${err instanceof Error ? err.message : 'Unknown'}`
        )
      }
    }

    // ─── Delete the settled holdings ───────────────────────────────────────
    // Done after transactions so evidence of ownership is preserved in the
    // ledger even if a user-level error occurred. The filter must mirror the
    // fetch above exactly, or holdings would be retired without being paid.
    const deleteQuery = supabase.from('holdings').delete().eq('sport', sport)

    if (purchasedBefore) {
      deleteQuery.lte('first_purchased_at', purchasedBefore)
    }

    const { error: deleteError } = await deleteQuery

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

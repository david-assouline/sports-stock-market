/**
 * Credit SC, record cost basis and retire positions atomically per player.
 * Failed runs retain their identity and completed settlements for safe retries.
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
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase configuration not found')
  const supabase = createClient(url, key)
  const cutoff = purchasedBefore
    ? new Date(purchasedBefore).toISOString()
    : null
  const { data: champion, error: championError } = await supabase
    .from('teams')
    .select('id')
    .eq('id', championTeamId)
    .eq('sport', sport)
    .maybeSingle()
  if (championError || !champion)
    throw new Error('Champion team not found in this sport')
  const { data: existing, error: readError } = await supabase
    .from('season_payouts')
    .select('id,status,champion_team_id,payout_per_share,purchased_before')
    .eq('sport', sport)
    .eq('season_year', seasonYear)
    .maybeSingle()
  if (readError) throw new Error(readError.message)
  if (existing && existing.status !== 'FAILED')
    throw new Error(
      `Season payout is already ${existing.status.toLowerCase()} (id: ${existing.id})`
    )
  if (
    existing &&
    (existing.champion_team_id !== championTeamId ||
      Number(existing.payout_per_share) !== payoutPerShare ||
      (existing.purchased_before
        ? new Date(existing.purchased_before).toISOString()
        : null) !== cutoff)
  )
    throw new Error('Retry must use the original champion, payout and cutoff')
  const claim = existing
    ? supabase
        .from('season_payouts')
        .update({ status: 'PENDING', error_message: null, completed_at: null })
        .eq('id', existing.id)
        .eq('status', 'FAILED')
    : supabase.from('season_payouts').insert({
        sport,
        season_year: seasonYear,
        champion_team_id: championTeamId,
        payout_per_share: payoutPerShare,
        purchased_before: cutoff,
        status: 'PENDING',
        triggered_by: triggeredBy ?? null,
      })
  const { data: row, error: claimError } = await claim.select('id').single()
  if (claimError || !row)
    throw new Error(claimError?.message ?? 'Could not start settlement')
  const payoutId: string = row.id
  const errors: string[] = []
  try {
    // No trading while positions are settled, or a buy mid-run could be
    // paid (or a sell dodge a retirement). Keeps the time and reason of an
    // earlier close, from the price job or /admin.
    const { error: closeError } = await supabase
      .from('sport_settings')
      .update({
        trading_closed_at: new Date().toISOString(),
        trading_closed_reason: 'Season payout running.',
      })
      .eq('sport', sport)
      .is('trading_closed_at', null)
    if (closeError)
      throw new Error(`Could not close trading: ${closeError.message}`)
    // Gather all player IDs before settlement starts deleting positions.
    const playerIds = new Set<string>()
    for (let offset = 0; ; offset += 1000) {
      let query = supabase
        .from('holdings')
        .select('id,user_id')
        .eq('sport', sport)
        .order('id')
        .range(offset, offset + 999)
      if (cutoff) query = query.lte('first_purchased_at', cutoff)
      const { data: rows, error } = await query
      if (error) throw new Error(error.message)
      for (const h of rows ?? []) playerIds.add(h.user_id)
      if (!rows || rows.length < 1000) break
    }
    for (const userId of playerIds) {
      const { error } = await supabase.rpc('settle_season_player', {
        p_payout_id: payoutId,
        p_user_id: userId,
        p_purchased_before: cutoff,
      })
      if (error) errors.push(`Player ${userId}: ${error.message}`)
    }
    // Read persisted totals, including successful players from an earlier attempt.
    const affected = new Set<string>()
    const winners = new Set<string>()
    let totalAmountPaid = 0
    for (let offset = 0; ; offset += 1000) {
      const { data: rows, error } = await supabase
        .from('transactions')
        .select('id,user_id,type,amount')
        .eq('season_payout_id', payoutId)
        .eq('status', 'COMPLETED')
        .order('id')
        .range(offset, offset + 999)
      if (error) throw new Error(error.message)
      for (const tx of rows ?? []) {
        affected.add(tx.user_id)
        if (tx.type === 'CHAMPIONSHIP') winners.add(tx.user_id)
        totalAmountPaid += Number(tx.amount)
      }
      if (!rows || rows.length < 1000) break
    }
    const status: SeasonPayoutStatus = errors.length ? 'FAILED' : 'COMPLETED'
    const { error: finishError } = await supabase
      .from('season_payouts')
      .update({
        status,
        total_users_affected: affected.size,
        total_winner_users: winners.size,
        total_amount_paid: totalAmountPaid,
        completed_at: new Date().toISOString(),
        error_message: errors.length ? errors.slice(0, 5).join('\n') : null,
      })
      .eq('id', payoutId)
    if (finishError) throw new Error(finishError.message)
    // The season is settled, so trading reopens for the next one. A failed
    // run stays closed until its retry completes.
    if (status === 'COMPLETED') {
      const { error: reopenError } = await supabase
        .from('sport_settings')
        .update({ trading_closed_at: null, trading_closed_reason: null })
        .eq('sport', sport)
      if (reopenError)
        errors.push(
          `Payout completed, but trading did not reopen: ${reopenError.message}. Reopen it in /admin.`
        )
    }
    return {
      payoutId,
      sport,
      seasonYear,
      championTeamId,
      payoutPerShare,
      totalUsersAffected: affected.size,
      totalWinnerUsers: winners.size,
      totalAmountPaid,
      errors,
      status,
      duration: formatDuration(startTime),
    }
  } catch (error) {
    const { error: statusError } = await supabase
      .from('season_payouts')
      .update({
        status: 'FAILED',
        completed_at: new Date().toISOString(),
        error_message: error instanceof Error ? error.message : 'Unknown error',
      })
      .eq('id', payoutId)
    if (statusError)
      throw new Error(
        'Settlement interrupted; tracking state could not be updated. Inspect the pending run before retrying.'
      )
    throw error
  }
}

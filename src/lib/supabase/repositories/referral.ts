import { createClient } from '@/lib/supabase/server'
import type { ReferralInvitation } from '@/lib/supabase/types'

export interface ReferralStats {
  pendingInvitations: number
  completedReferrals: number
  totalEarnings: number
  invitations: ReferralInvitation[]
}

/**
 * Create a new referral invitation
 * Stores the invited email and links it to the referrer
 */
export async function createInvitation(
  referrerId: string,
  invitedEmail: string
): Promise<{
  success: boolean
  error?: string
  invitation?: ReferralInvitation
}> {
  const supabase = await createClient()

  try {
    const normalizedEmail = invitedEmail.toLowerCase().trim()

    // Check if email is already invited
    const { data: existingInvitation } = await supabase
      .from('referral_invitations')
      .select('id')
      .eq('invited_email', normalizedEmail)
      .single()

    if (existingInvitation) {
      return {
        success: false,
        error: 'This email has already been invited',
      }
    }

    // Check if user is trying to invite themselves
    const { data: referrer } = await supabase
      .from('users')
      .select('email')
      .eq('id', referrerId)
      .single()

    if (referrer?.email.toLowerCase() === normalizedEmail) {
      return {
        success: false,
        error: 'You cannot refer yourself',
      }
    }

    // Check if this email is already registered
    const { data: existingUser } = await supabase
      .from('users')
      .select('id')
      .eq('email', normalizedEmail)
      .single()

    if (existingUser) {
      return {
        success: false,
        error: 'This email is already registered',
      }
    }

    // Create invitation
    const { data: invitation, error } = await supabase
      .from('referral_invitations')
      .insert({
        referrer_id: referrerId,
        invited_email: normalizedEmail,
        status: 'PENDING',
        bonus_amount: 500,
        invited_at: new Date().toISOString(),
      })
      .select()
      .single()

    if (error || !invitation) {
      console.error('Error creating referral invitation:', error)
      return {
        success: false,
        error: 'Failed to create invitation',
      }
    }

    return {
      success: true,
      invitation: invitation as ReferralInvitation,
    }
  } catch (error) {
    console.error('Error creating referral invitation:', error)
    return {
      success: false,
      error: 'Failed to create invitation',
    }
  }
}

/**
 * Find a referral invitation by email
 * Used during sign-up to check if user was referred
 */
export async function findInvitationByEmail(
  email: string
): Promise<ReferralInvitation | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('referral_invitations')
    .select('*')
    .eq('invited_email', email.toLowerCase().trim())
    .eq('status', 'PENDING')
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null
    console.error('[REFERRAL] Error finding invitation:', error)
    return null
  }

  return data as ReferralInvitation
}

/**
 * Complete a referral and award bonus to referrer
 * Called when referred user makes their first trade
 * Uses sequential operations (Supabase doesn't support transactions in JS client)
 */
export async function completeReferral(
  referredUserId: string
): Promise<{ success: boolean; error?: string; bonusAwarded?: number }> {
  const supabase = await createClient()

  try {
    // Find the referred user and get their email
    const { data: referredUser, error: userError } = await supabase
      .from('users')
      .select('email, has_completed_first_trade')
      .eq('id', referredUserId)
      .single()

    if (userError || !referredUser) {
      return { success: false, error: 'User not found' }
    }

    // Check if user has already completed first trade
    if (referredUser.has_completed_first_trade) {
      return { success: false, error: 'First trade bonus already awarded' }
    }

    // Look up referral invitation by user's EMAIL.
    //
    // Oldest pending invitation wins, and .maybeSingle() rather than .single():
    // nothing stops two people inviting the same address, and .single() treats
    // more than one match as an error — which silently denied the bonus to
    // everyone involved instead of crediting the person who invited first.
    const { data: invitationData, error: invError } = await supabase
      .from('referral_invitations')
      .select('*')
      .eq('invited_email', referredUser.email.toLowerCase().trim())
      .eq('status', 'PENDING')
      .order('invited_at', { ascending: true })
      .limit(1)
      .maybeSingle()

    if (invError || !invitationData) {
      return { success: false, error: 'No pending referral invitation found' }
    }

    const invitation = invitationData as ReferralInvitation

    // Find the referrer
    const { data: referrer, error: refError } = await supabase
      .from('users')
      .select('balance')
      .eq('id', invitation.referrer_id)
      .single()

    if (refError || !referrer) {
      return { success: false, error: 'Referrer not found' }
    }

    const bonusAmount = invitation.bonus_amount

    // Get current referrer stats
    const { data: refStats } = await supabase
      .from('users')
      .select('referral_count, referral_earnings')
      .eq('id', invitation.referrer_id)
      .single()

    // Update referrer's balance and stats
    const { error: updateRefError } = await supabase
      .from('users')
      .update({
        balance: referrer.balance + bonusAmount,
        referral_count: (refStats?.referral_count ?? 0) + 1,
        referral_earnings: (refStats?.referral_earnings ?? 0) + bonusAmount,
      })
      .eq('id', invitation.referrer_id)

    if (updateRefError) {
      console.error('[REFERRAL] Error updating referrer stats:', updateRefError)
    }

    // Create BONUS transaction for referrer
    await supabase.from('transactions').insert({
      user_id: invitation.referrer_id,
      type: 'BONUS',
      amount: bonusAmount,
      balance_after: referrer.balance + bonusAmount,
      description: `Referral bonus for inviting a friend`,
      status: 'COMPLETED',
    })

    // Update referred user: mark first trade complete AND set referredBy
    await supabase
      .from('users')
      .update({
        has_completed_first_trade: true,
        referred_by: invitation.referrer_id,
      })
      .eq('id', referredUserId)

    // Update invitation: set referredUserId and mark as COMPLETED
    await supabase
      .from('referral_invitations')
      .update({
        referred_user_id: referredUserId,
        status: 'COMPLETED',
        completed_at: new Date().toISOString(),
      })
      .eq('id', invitation.id)

    return {
      success: true,
      bonusAwarded: bonusAmount,
    }
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Failed to complete referral'
    if (errorMessage !== 'No pending referral invitation found') {
      console.error('Error completing referral:', error)
    }

    return {
      success: false,
      error: errorMessage,
    }
  }
}

/**
 * Get user's referral statistics
 * Returns pending invitations, completed referrals, and total earnings
 */
export async function getUserReferralStats(
  userId: string
): Promise<ReferralStats> {
  const supabase = await createClient()

  const [userResult, invitationsResult] = await Promise.all([
    supabase
      .from('users')
      .select('referral_earnings')
      .eq('id', userId)
      .single(),
    supabase
      .from('referral_invitations')
      .select('*')
      .eq('referrer_id', userId)
      .order('invited_at', { ascending: false }),
  ])

  const invitations = (invitationsResult.data || []) as ReferralInvitation[]

  const pendingCount = invitations.filter(
    (inv) => inv.status === 'PENDING'
  ).length
  const completedCount = invitations.filter(
    (inv) => inv.status === 'COMPLETED'
  ).length

  return {
    pendingInvitations: pendingCount,
    completedReferrals: completedCount,
    totalEarnings: userResult.data?.referral_earnings || 0,
    invitations,
  }
}

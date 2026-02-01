'use server'

import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'
import {
  createInvitation,
  getUserReferralStats,
  type ReferralStats,
} from '@/lib/supabase/repositories/referral'
import { getUserById } from '@/lib/supabase/repositories/user'
import { sendReferralInvitationEmail } from '@/lib/email/resend'

// ============================================================================
// REFERRAL SERVER ACTIONS
// ============================================================================

const emailSchema = z.email('Invalid email address')

export interface SendReferralResult {
  success: boolean
  error?: string
}

/**
 * Send a referral invitation email
 * Validates email, creates invitation record, and sends email
 */
export async function sendReferralInvite(
  email: string
): Promise<SendReferralResult> {
  try {
    const supabase = await createClient()

    // Get authenticated user
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser()

    if (!authUser) {
      return {
        success: false,
        error: 'You must be logged in to send referrals',
      }
    }

    // Validate email format
    const validationResult = emailSchema.safeParse(email)
    if (!validationResult.success) {
      return {
        success: false,
        error: 'Please enter a valid email address',
      }
    }

    const trimmedEmail = email.trim().toLowerCase()

    // Get current user info for email
    const dbUser = await getUserById(authUser.id)
    if (!dbUser) {
      return {
        success: false,
        error: 'User not found',
      }
    }

    const referrerName =
      authUser.user_metadata?.full_name ||
      authUser.user_metadata?.name ||
      dbUser.username ||
      'A friend'

    const referrerEmail = authUser.email || 'no-email@example.com'

    // Create invitation in database
    const invitationResult = await createInvitation(authUser.id, trimmedEmail)

    if (!invitationResult.success) {
      return {
        success: false,
        error: invitationResult.error,
      }
    }

    // Send invitation email
    const emailResult = await sendReferralInvitationEmail(
      trimmedEmail,
      referrerName,
      referrerEmail
    )

    if (!emailResult.success) {
      // Email failed but invitation was created - still count as success
      console.error(
        'Email send failed but invitation created:',
        emailResult.error
      )
      return {
        success: true,
        error: 'Invitation saved but email failed to send. Try again later.',
      }
    }

    return {
      success: true,
    }
  } catch (error) {
    console.error('Error in sendReferralInvite:', error)
    return {
      success: false,
      error: 'An unexpected error occurred. Please try again.',
    }
  }
}

/**
 * Get current user's referral statistics
 * Returns pending invitations, completed referrals, and earnings
 */
export async function getReferralStats(): Promise<ReferralStats | null> {
  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return null
    }

    const stats = await getUserReferralStats(user.id)
    return stats
  } catch (error) {
    console.error('Error fetching referral stats:', error)
    return null
  }
}

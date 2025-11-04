'use server'

import { auth, currentUser } from '@clerk/nextjs/server'
import { z } from 'zod'
import {
  createInvitation,
  getUserReferralStats,
  type ReferralStats,
} from '@/lib/db/repositories/referral'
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
    // Get authenticated user
    const { userId } = await auth()

    if (!userId) {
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
    const clerkUser = await currentUser()
    if (!clerkUser) {
      return {
        success: false,
        error: 'User not found',
      }
    }

    const referrerName =
      clerkUser.firstName && clerkUser.lastName
        ? `${clerkUser.firstName} ${clerkUser.lastName}`
        : clerkUser.username || 'A friend'

    const referrerEmail =
      clerkUser.emailAddresses[0]?.emailAddress || 'no-email@example.com'

    // Create invitation in database
    const invitationResult = await createInvitation(userId, trimmedEmail)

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
    const { userId } = await auth()

    if (!userId) {
      return null
    }

    const stats = await getUserReferralStats(userId)
    return stats
  } catch (error) {
    console.error('Error fetching referral stats:', error)
    return null
  }
}

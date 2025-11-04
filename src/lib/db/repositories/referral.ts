import mongoose from 'mongoose'
import connectDB from '@/lib/db/mongoose'
import ReferralInvitationModel, {
  type ReferralInvitation,
} from '@/lib/db/models/ReferralInvitation'
import UserModel from '@/lib/db/models/User'
import TransactionModel from '@/lib/db/models/Transaction'

// ============================================================================
// REFERRAL REPOSITORY - Handles referral invitations and bonus awards
// ============================================================================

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
  referrerClerkId: string,
  invitedEmail: string
): Promise<{
  success: boolean
  error?: string
  invitation?: ReferralInvitation
}> {
  await connectDB()

  try {
    // Check if email is already invited
    const existingInvitation = await ReferralInvitationModel.findOne({
      invitedEmail: invitedEmail.toLowerCase().trim(),
    }).lean()

    if (existingInvitation) {
      return {
        success: false,
        error: 'This email has already been invited',
      }
    }

    // Check if user is trying to invite themselves
    const referrer = await UserModel.findOne({
      clerkId: referrerClerkId,
    }).lean()
    if (referrer?.email.toLowerCase() === invitedEmail.toLowerCase()) {
      return {
        success: false,
        error: 'You cannot refer yourself',
      }
    }

    // Check if this email is already registered
    const existingUser = await UserModel.findOne({
      email: invitedEmail.toLowerCase().trim(),
    }).lean()

    if (existingUser) {
      return {
        success: false,
        error: 'This email is already registered',
      }
    }

    // Create invitation
    const invitation = await ReferralInvitationModel.create({
      referrerClerkId,
      invitedEmail: invitedEmail.toLowerCase().trim(),
      status: 'PENDING',
      bonusAmount: 500,
      invitedAt: new Date(),
    })

    return {
      success: true,
      invitation: invitation.toObject(),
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
  await connectDB()
  return ReferralInvitationModel.findOne({
    invitedEmail: email.toLowerCase().trim(),
    status: 'PENDING',
  }).lean()
}

/**
 * Complete a referral and award bonus to referrer
 * Called when referred user makes their first trade
 * Looks up referral by EMAIL - doesn't rely on webhook-set fields
 * Uses ACID transaction to ensure data consistency
 */
export async function completeReferral(
  referredUserClerkId: string
): Promise<{ success: boolean; error?: string; bonusAwarded?: number }> {
  await connectDB()

  const session = await mongoose.startSession()

  try {
    let bonusAwarded = 0

    await session.withTransaction(async () => {
      // Find the referred user and get their email
      const referredUser = await UserModel.findOne({
        clerkId: referredUserClerkId,
      }).session(session)

      if (!referredUser) {
        throw new Error('User not found')
      }

      // Check if user has already completed first trade
      if (referredUser.hasCompletedFirstTrade) {
        throw new Error('First trade bonus already awarded')
      }

      // Look up referral invitation by user's EMAIL (not by referredBy field)
      const invitation = await ReferralInvitationModel.findOne({
        invitedEmail: referredUser.email.toLowerCase().trim(),
        status: 'PENDING',
      }).session(session)

      // If no pending invitation found, this user wasn't referred - exit gracefully
      if (!invitation) {
        // Not an error - just means user wasn't referred
        throw new Error('No pending referral invitation found')
      }

      // Find the referrer
      const referrer = await UserModel.findOne({
        clerkId: invitation.referrerClerkId,
      }).session(session)

      if (!referrer) {
        throw new Error('Referrer not found')
      }

      const bonusAmount = invitation.bonusAmount

      // Update referrer's balance and stats
      await UserModel.updateOne(
        { clerkId: invitation.referrerClerkId },
        {
          $inc: {
            balance: bonusAmount,
            referralCount: 1,
            referralEarnings: bonusAmount,
          },
        }
      ).session(session)

      // Create BONUS transaction for referrer
      await TransactionModel.create(
        [
          {
            userId: invitation.referrerClerkId,
            type: 'BONUS',
            amount: bonusAmount,
            balanceAfter: referrer.balance + bonusAmount,
            description: `Referral bonus for inviting ${referredUser.username || referredUser.email}`,
            status: 'COMPLETED',
          },
        ],
        { session }
      )

      // Update referred user: mark first trade complete AND set referredBy
      await UserModel.updateOne(
        { clerkId: referredUserClerkId },
        {
          $set: {
            hasCompletedFirstTrade: true,
            referredBy: invitation.referrerClerkId,
          },
        }
      ).session(session)

      // Update invitation: set referredUserClerkId and mark as COMPLETED
      await ReferralInvitationModel.updateOne(
        { _id: invitation._id },
        {
          $set: {
            referredUserClerkId: referredUserClerkId,
            status: 'COMPLETED',
            completedAt: new Date(),
          },
        }
      ).session(session)

      bonusAwarded = bonusAmount
    })

    await session.endSession()

    return {
      success: true,
      bonusAwarded,
    }
  } catch (error) {
    await session.endSession()

    // Log for debugging but don't treat as error if user just wasn't referred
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
  clerkId: string
): Promise<ReferralStats> {
  await connectDB()

  const user = await UserModel.findOne({ clerkId }).lean()

  const invitations = await ReferralInvitationModel.find({
    referrerClerkId: clerkId,
  })
    .sort({ invitedAt: -1 })
    .lean()

  const pendingCount = invitations.filter(
    (inv) => inv.status === 'PENDING'
  ).length
  const completedCount = invitations.filter(
    (inv) => inv.status === 'COMPLETED'
  ).length

  // Serialize invitations for client components (convert ObjectId to string)
  const serializedInvitations = invitations.map((inv) => ({
    ...inv,
    _id: inv._id?.toString(),
    invitedAt:
      inv.invitedAt instanceof Date ? inv.invitedAt : new Date(inv.invitedAt),
    completedAt: inv.completedAt
      ? inv.completedAt instanceof Date
        ? inv.completedAt
        : new Date(inv.completedAt)
      : undefined,
  }))

  return {
    pendingInvitations: pendingCount,
    completedReferrals: completedCount,
    totalEarnings: user?.referralEarnings || 0,
    invitations: serializedInvitations as ReferralInvitation[],
  }
}

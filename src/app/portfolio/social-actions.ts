'use server'

import { auth } from '@clerk/nextjs/server'
import connectDB from '@/lib/db/mongoose'
import UserModel from '@/lib/db/models/User'
import { revalidatePath } from 'next/cache'

// ============================================================================
// TYPES
// ============================================================================

export interface UserSocialStats {
  followers: number
  following: number
  rank: number | null
  isFollowing: boolean
}

// ============================================================================
// SERVER ACTIONS
// ============================================================================

/**
 * Get user's social stats (followers, following, rank)
 * @param username - Username of the profile to view
 * @returns Social stats including whether current user follows this profile
 */
export async function getUserSocialStats(
  username: string
): Promise<UserSocialStats> {
  try {
    await connectDB()

    // Get the profile user
    const profileUser = await UserModel.findOne({ username }).lean()

    if (!profileUser) {
      return {
        followers: 0,
        following: 0,
        rank: null,
        isFollowing: false,
      }
    }

    // Check if current user is authenticated
    const { userId } = await auth()

    // Check if current user is following this profile
    let isFollowing = false
    if (userId && userId !== profileUser.clerkId) {
      isFollowing = profileUser.followers?.includes(userId) ?? false
    }

    return {
      followers: profileUser.followers?.length ?? 0,
      following: profileUser.following?.length ?? 0,
      rank: profileUser.rank ?? null,
      isFollowing,
    }
  } catch (error) {
    console.error('[SOCIAL] Get user social stats failed:', error)
    return {
      followers: 0,
      following: 0,
      rank: null,
      isFollowing: false,
    }
  }
}

/**
 * Toggle follow status for a user
 * @param username - Username of the user to follow/unfollow
 * @returns Success status and new following state
 */
export async function toggleFollow(
  username: string
): Promise<{ success: boolean; isFollowing: boolean; error?: string }> {
  try {
    const { userId } = await auth()

    if (!userId) {
      return {
        success: false,
        isFollowing: false,
        error: 'You must be signed in to follow users',
      }
    }

    await connectDB()

    // Get the target user
    const targetUser = await UserModel.findOne({ username })

    if (!targetUser) {
      return {
        success: false,
        isFollowing: false,
        error: 'User not found',
      }
    }

    // Can't follow yourself
    if (targetUser.clerkId === userId) {
      return {
        success: false,
        isFollowing: false,
        error: 'You cannot follow yourself',
      }
    }

    // Check current follow status
    const isCurrentlyFollowing = targetUser.followers?.includes(userId) ?? false

    if (isCurrentlyFollowing) {
      // Unfollow: Remove userId from target's followers and target from user's following
      await Promise.all([
        UserModel.updateOne({ username }, { $pull: { followers: userId } }),
        UserModel.updateOne(
          { clerkId: userId },
          { $pull: { following: targetUser.clerkId } }
        ),
      ])

      // Revalidate the portfolio page
      revalidatePath(`/portfolio/${username}`)

      return {
        success: true,
        isFollowing: false,
      }
    } else {
      // Follow: Add userId to target's followers and target to user's following
      await Promise.all([
        UserModel.updateOne({ username }, { $addToSet: { followers: userId } }),
        UserModel.updateOne(
          { clerkId: userId },
          { $addToSet: { following: targetUser.clerkId } }
        ),
      ])

      // Revalidate the portfolio page
      revalidatePath(`/portfolio/${username}`)

      return {
        success: true,
        isFollowing: true,
      }
    }
  } catch (error) {
    console.error('[SOCIAL] Toggle follow failed:', error)
    return {
      success: false,
      isFollowing: false,
      error: 'Failed to update follow status',
    }
  }
}

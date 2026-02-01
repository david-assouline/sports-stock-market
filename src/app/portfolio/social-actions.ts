'use server'

import { createClient } from '@/lib/supabase/server'
import { getUserByUsername } from '@/lib/supabase/repositories/user'
import { revalidatePath } from 'next/cache'
import type { User } from '@/lib/supabase/types'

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
    const supabase = await createClient()

    // Get the profile user
    const profileUser = await getUserByUsername(username)

    if (!profileUser) {
      return {
        followers: 0,
        following: 0,
        rank: null,
        isFollowing: false,
      }
    }

    // Check if current user is authenticated
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser()

    // Check if current user is following this profile
    let isFollowing = false
    if (authUser && authUser.id !== profileUser.id) {
      isFollowing = profileUser.followers?.includes(authUser.id) ?? false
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
    const supabase = await createClient()

    const {
      data: { user: authUser },
    } = await supabase.auth.getUser()

    if (!authUser) {
      return {
        success: false,
        isFollowing: false,
        error: 'You must be signed in to follow users',
      }
    }

    // Get the target user
    const targetUser = await getUserByUsername(username)

    if (!targetUser) {
      return {
        success: false,
        isFollowing: false,
        error: 'User not found',
      }
    }

    // Can't follow yourself
    if (targetUser.id === authUser.id) {
      return {
        success: false,
        isFollowing: false,
        error: 'You cannot follow yourself',
      }
    }

    // Get current user's data
    const { data: currentUserData } = await supabase
      .from('users')
      .select('following')
      .eq('id', authUser.id)
      .single()

    const currentUser = currentUserData as Pick<User, 'following'> | null

    // Check current follow status
    const isCurrentlyFollowing =
      targetUser.followers?.includes(authUser.id) ?? false

    if (isCurrentlyFollowing) {
      // Unfollow: Remove authUser.id from target's followers and target from user's following
      const newTargetFollowers = targetUser.followers.filter(
        (id) => id !== authUser.id
      )
      const newCurrentFollowing = (currentUser?.following || []).filter(
        (id) => id !== targetUser.id
      )

      await Promise.all([
        supabase
          .from('users')
          .update({ followers: newTargetFollowers })
          .eq('id', targetUser.id),
        supabase
          .from('users')
          .update({ following: newCurrentFollowing })
          .eq('id', authUser.id),
      ])

      // Revalidate the portfolio page
      revalidatePath(`/portfolio/${username}`)

      return {
        success: true,
        isFollowing: false,
      }
    } else {
      // Follow: Add authUser.id to target's followers and target to user's following
      const newTargetFollowers = [...(targetUser.followers || []), authUser.id]
      const newCurrentFollowing = [
        ...(currentUser?.following || []),
        targetUser.id,
      ]

      await Promise.all([
        supabase
          .from('users')
          .update({ followers: newTargetFollowers })
          .eq('id', targetUser.id),
        supabase
          .from('users')
          .update({ following: newCurrentFollowing })
          .eq('id', authUser.id),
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

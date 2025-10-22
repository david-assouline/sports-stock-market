'use server'

import { auth, currentUser } from '@clerk/nextjs/server'
import {
  getUserWithBalance,
  updateLastLoginAt,
} from '@/lib/db/repositories/user'

export interface UserData {
  name: string
  email: string
  avatar: string
  balance: number
}

/**
 * Get current user's data including balance from database
 * Returns user info from Clerk + balance from MongoDB
 */
export async function getCurrentUserData(): Promise<UserData | null> {
  try {
    // Get authenticated user ID
    const { userId } = await auth()

    if (!userId) {
      return null
    }

    // Get full user data from Clerk
    const clerkUser = await currentUser()

    if (!clerkUser) {
      return null
    }

    // Get user balance from database
    const dbUser = await getUserWithBalance(userId)

    // Update last login timestamp (fire and forget, don't block on errors)
    updateLastLoginAt(userId).catch((error) => {
      console.error('Failed to update lastLoginAt:', error)
    })

    // Extract user info
    const name =
      clerkUser.firstName && clerkUser.lastName
        ? `${clerkUser.firstName} ${clerkUser.lastName}`
        : clerkUser.username ||
          clerkUser.emailAddresses[0]?.emailAddress ||
          'User'

    const email =
      clerkUser.emailAddresses[0]?.emailAddress || 'no-email@example.com'

    const avatar = clerkUser.imageUrl || '/avatars/default.jpg'

    const balance = dbUser?.balance ?? 0

    return {
      name,
      email,
      avatar,
      balance,
    }
  } catch (error) {
    console.error('Error fetching user data:', error)
    return null
  }
}

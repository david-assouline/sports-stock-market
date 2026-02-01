'use server'

import { createClient } from '@/lib/supabase/server'
import { getUserById } from '@/lib/supabase/repositories/user'

export interface UserData {
  name: string
  username: string
  email: string
  avatar: string
  balance: number
}

/**
 * Get current user's data including balance from database
 * Returns user info from Supabase Auth + balance from database
 */
export async function getCurrentUserData(): Promise<UserData | null> {
  try {
    const supabase = await createClient()

    // Get authenticated user
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser()

    if (!authUser) {
      return null
    }

    // Get user data from database
    const dbUser = await getUserById(authUser.id)

    // Extract user info
    const name =
      authUser.user_metadata?.full_name ||
      authUser.user_metadata?.name ||
      dbUser?.username ||
      authUser.email?.split('@')[0] ||
      'User'

    const username = dbUser?.username || authUser.email?.split('@')[0] || 'user'

    const email = authUser.email || 'no-email@example.com'

    const avatar =
      authUser.user_metadata?.avatar_url ||
      authUser.user_metadata?.picture ||
      '/avatars/default.jpg'

    const balance = dbUser?.balance ?? 0

    return {
      name,
      username,
      email,
      avatar,
      balance,
    }
  } catch (error) {
    console.error('Error fetching user data:', error)
    return null
  }
}

/**
 * Get current authenticated user ID
 */
export async function getCurrentUserId(): Promise<string | null> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user?.id || null
}

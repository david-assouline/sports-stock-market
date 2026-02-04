import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import type { User } from '@/lib/supabase/types'

export default async function PortfolioRedirectPage() {
  const supabase = await createClient()

  // Get authenticated user
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser()

  if (!authUser) {
    // Redirect to sign-in if not authenticated
    redirect('/sign-in')
  }

  // Get user's username
  const { data: userData } = await supabase
    .from('users')
    .select('username')
    .eq('id', authUser.id)
    .single()

  const user = userData as Pick<User, 'username'> | null

  if (!user?.username) {
    // If user doesn't have a username, redirect to onboarding
    redirect('/onboarding')
  }

  // Redirect to the user's portfolio page
  redirect(`/portfolio/${user.username}`)
}

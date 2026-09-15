'use server'

import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'

export async function deleteAccount(): Promise<{
  success: boolean
  error?: string
}> {
  try {
    const supabase = await createClient()

    // Get authenticated user
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { success: false, error: 'Not authenticated' }
    }

    const userId = user.id

    // Delete user data in order (respecting foreign key constraints)
    // 1. Delete portfolio history
    const { error: portfolioHistoryError } = await supabase
      .from('portfolio_history')
      .delete()
      .eq('user_id', userId)

    if (portfolioHistoryError) {
      console.error(
        '[DELETE_ACCOUNT] Error deleting portfolio history:',
        portfolioHistoryError
      )
    }

    // 2. Delete transactions
    const { error: transactionsError } = await supabase
      .from('transactions')
      .delete()
      .eq('user_id', userId)

    if (transactionsError) {
      console.error(
        '[DELETE_ACCOUNT] Error deleting transactions:',
        transactionsError
      )
    }

    // 3. Delete holdings
    const { error: holdingsError } = await supabase
      .from('holdings')
      .delete()
      .eq('user_id', userId)

    if (holdingsError) {
      console.error('[DELETE_ACCOUNT] Error deleting holdings:', holdingsError)
    }

    // 4. Delete referral invitations (as referrer)
    const { error: referralsError } = await supabase
      .from('referral_invitations')
      .delete()
      .eq('referrer_id', userId)

    if (referralsError) {
      console.error(
        '[DELETE_ACCOUNT] Error deleting referrals:',
        referralsError
      )
    }

    // 5. Clear referred_user_id from referral invitations where this user was referred
    await supabase
      .from('referral_invitations')
      .update({ referred_user_id: null })
      .eq('referred_user_id', userId)

    // 6. Clear referred_by from other users who were referred by this user
    await supabase
      .from('users')
      .update({ referred_by: null })
      .eq('referred_by', userId)

    // 7. Delete the user record (this will cascade delete due to ON DELETE CASCADE)
    const { error: userError } = await supabase
      .from('users')
      .delete()
      .eq('id', userId)

    if (userError) {
      console.error('[DELETE_ACCOUNT] Error deleting user:', userError)
      return { success: false, error: 'Failed to delete account' }
    }

    // 8. Delete the auth user.
    //
    // Leaving it behind did not merely litter the auth table: the account
    // stayed signable-in with no public.users row behind it, and because
    // handle_new_user only fires on INSERT into auth.users, signing back in
    // never rebuilt the profile. The address could not be registered again
    // either, so a deleted account became unusable rather than gone.
    //
    // Requires the service role. `userId` comes from the verified session
    // above and is never taken from the caller, so this can only ever remove
    // the account making the request.
    const admin = createAdminClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    const { error: authUserError } = await admin.auth.admin.deleteUser(userId)

    if (authUserError) {
      // The profile and its data are already gone, so the account is
      // effectively deleted; surface the failure rather than reporting a
      // clean success while a sign-in-capable auth record survives.
      console.error('[DELETE_ACCOUNT] Error deleting auth user:', authUserError)
      return {
        success: false,
        error:
          'Your data was removed but the login could not be deleted. Please contact support.',
      }
    }

    return { success: true }
  } catch (error) {
    console.error('[DELETE_ACCOUNT] Unexpected error:', error)
    return { success: false, error: 'An unexpected error occurred' }
  }
}

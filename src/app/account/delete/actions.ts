'use server'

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

    // 8. Delete the auth user (this requires admin/service role typically)
    // The user record deletion above should handle most data
    // Auth user will be orphaned but can be cleaned up separately

    return { success: true }
  } catch (error) {
    console.error('[DELETE_ACCOUNT] Unexpected error:', error)
    return { success: false, error: 'An unexpected error occurred' }
  }
}

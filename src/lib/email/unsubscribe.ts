import 'server-only'

import { createAdminClient } from '@/lib/supabase/admin'
import {
  unsubscribeSecret,
  verifiedUnsubscribeUser,
} from '@/lib/email/unsubscribe-token'

export type UnsubscribeOutcome = 'unsubscribed' | 'invalid' | 'error'

/**
 * Turn off marketing email (users.email_notifications) for the player a
 * signed link names. Safe to repeat.
 */
export async function unsubscribeFromLink(input: {
  u?: unknown
  t?: unknown
}): Promise<UnsubscribeOutcome> {
  const userId = verifiedUnsubscribeUser(input, unsubscribeSecret())
  if (!userId) return 'invalid'

  const supabase = createAdminClient()
  if (!supabase) return 'error'

  const { error } = await supabase
    .from('users')
    .update({ email_notifications: false })
    .eq('id', userId)
  if (error) {
    console.error('[UNSUBSCRIBE] Update failed:', error.message)
    return 'error'
  }
  return 'unsubscribed'
}

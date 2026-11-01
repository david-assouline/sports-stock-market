import 'server-only'

import { createAdminClient } from '@/lib/supabase/admin'
import {
  unsubscribeSecret,
  verifiedInviteOptOut,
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

/**
 * Stop invite emails to the address a signed invite link was sent to. The
 * address goes on invite_email_suppressions; safe to repeat.
 */
export async function optOutOfInvitesFromLink(input: {
  i?: unknown
  t?: unknown
}): Promise<UnsubscribeOutcome> {
  const attemptId = verifiedInviteOptOut(input, unsubscribeSecret())
  if (!attemptId) return 'invalid'

  const supabase = createAdminClient()
  if (!supabase) return 'error'

  const { data, error } = await supabase.rpc('suppress_invite_email', {
    p_attempt: attemptId,
  })
  if (error) {
    console.error('[UNSUBSCRIBE] Invite opt-out failed:', error.message)
    return 'error'
  }
  return data ? 'unsubscribed' : 'invalid'
}

/** Either kind of signed link: a player's (?u=) or an invite's (?i=). */
export function unsubscribeAny(input: {
  u?: unknown
  i?: unknown
  t?: unknown
}): Promise<UnsubscribeOutcome> {
  return input.i !== undefined && input.i !== null
    ? optOutOfInvitesFromLink(input)
    : unsubscribeFromLink(input)
}

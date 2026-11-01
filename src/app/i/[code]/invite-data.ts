import 'server-only'

import { inviteCodeSchema, publicUsername } from '@/lib/referrals'
import { createAdminClient } from '@/lib/supabase/admin'

/** Resolves an invite code to the inviter's public username, or null. */
export async function findInviter(
  rawCode: string
): Promise<{ code: string; username: string } | null> {
  const parsed = inviteCodeSchema.safeParse(rawCode)
  if (!parsed.success) return null

  const admin = createAdminClient()
  if (!admin) return null

  const { data, error } = await admin
    .from('users')
    .select('username, referral_code')
    .eq('referral_code', parsed.data)
    .maybeSingle()
  if (error) {
    console.error('[INVITE_PAGE] Lookup failed:', error.message)
    return null
  }
  if (!data) return null

  return { code: data.referral_code, username: publicUsername(data.username) }
}

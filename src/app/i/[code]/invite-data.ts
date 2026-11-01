import 'server-only'

import {
  groupCodeSchema,
  inviteCodeSchema,
  publicUsername,
} from '@/lib/referrals'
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

/** Resolves a group code to the group's name and size (get_group_invite). */
export async function findGroup(
  rawCode: string
): Promise<{ code: string; name: string; members: number } | null> {
  const parsed = groupCodeSchema.safeParse(rawCode)
  if (!parsed.success) return null

  const admin = createAdminClient()
  if (!admin) return null

  const { data, error } = await admin.rpc('get_group_invite', {
    p_code: parsed.data,
  })
  if (error) {
    console.error('[INVITE_PAGE] Group lookup failed:', error.message)
    return null
  }
  if (!data) return null
  return { code: parsed.data, name: data.name, members: Number(data.members) }
}

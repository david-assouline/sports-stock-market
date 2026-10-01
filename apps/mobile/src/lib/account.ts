import { z } from 'zod'
import { errorMessage, supabase } from '@/lib/supabase'

export const AVATARS = {
  initials: '',
  hockey: '🏒',
  football: '🏈',
  soccer: '⚽',
  basketball: '🏀',
  baseball: '⚾',
  racing: '🏁',
  star: '⭐',
  flame: '🔥',
} as const
export type AvatarKey = keyof typeof AVATARS
export function validatedValue<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value)
  if (!result.success)
    throw new Error(result.error.issues[0]?.message ?? 'Check your details.')
  return result.data
}
export const usernameSchema = z
  .string()
  .trim()
  .regex(
    /^[A-Za-z0-9_.-]{3,20}$/,
    'Use 3–20 letters, numbers, dots, underscores or hyphens.'
  )
export const emailSchema = z
  .email('Enter a valid email address.')
  .transform((email) => email.trim())
export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters for your password.')
export interface AccountProfile {
  id: string
  username: string
  avatar_key: AvatarKey
  onboarded_at: string | null
  balance: number
}
export async function fetchAccountProfile(): Promise<AccountProfile> {
  const { data, error } = await supabase.rpc('get_account_profile')
  if (error) throw new Error(errorMessage(error))
  if (!data) throw new Error('Account profile could not be loaded. Try again.')
  return data as AccountProfile
}
export async function saveAccountProfile(
  username: string,
  avatar: AvatarKey
): Promise<AccountProfile> {
  const handle = validatedValue(usernameSchema, username)
  if (!Object.hasOwn(AVATARS, avatar))
    throw new Error('Choose an available avatar.')
  const { data, error } = await supabase.rpc('update_player_account', {
    p_username: handle,
    p_avatar_key: avatar,
  })
  if (error) throw new Error(errorMessage(error))
  if (!data) throw new Error('Account profile could not be loaded. Try again.')
  return data as AccountProfile
}

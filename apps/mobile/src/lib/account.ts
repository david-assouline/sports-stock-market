import { z } from 'zod'
import { errorMessage, supabase } from '@/lib/supabase'

// Sport avatars only. Older keys (racing, star, flame) may still come back
// from the server; Avatar falls back to initials for anything not listed here.
export const AVATARS = {
  initials: '',
  hockey: '🏒',
  football: '🏈',
  soccer: '⚽',
  basketball: '🏀',
  baseball: '⚾',
} as const
export type AvatarKey = keyof typeof AVATARS
/** Spoken name for each avatar choice. */
export const AVATAR_LABELS: Record<AvatarKey, string> = {
  initials: 'First letter of your username',
  hockey: 'Hockey',
  football: 'Football',
  soccer: 'Soccer',
  basketball: 'Basketball',
  baseball: 'Baseball',
}
/** A retired or unknown avatar key becomes initials. */
export function knownAvatar(key: string | null | undefined): AvatarKey {
  return key && Object.hasOwn(AVATARS, key) ? (key as AvatarKey) : 'initials'
}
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
  /** Optional favorite team (teams.id); see useFavoriteTeam(). */
  favorite_team_id: string | null
}
// Older servers omit the field; normalise to null.
function withFavorite(data: unknown): AccountProfile {
  const row = data as Omit<AccountProfile, 'favorite_team_id'> & {
    favorite_team_id?: string | null
  }
  return { ...row, favorite_team_id: row.favorite_team_id ?? null }
}
export async function fetchAccountProfile(): Promise<AccountProfile> {
  const { data, error } = await supabase.rpc('get_account_profile')
  if (error) throw new Error(errorMessage(error))
  if (!data) throw new Error('Account profile could not be loaded. Try again.')
  return withFavorite(data)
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
  return withFavorite(data)
}

const teamIdSchema = z.uuid('Choose an available team.').nullable()
/** Sets (or clears, with null) the player's favorite team. */
export async function saveFavoriteTeam(
  teamId: string | null
): Promise<AccountProfile> {
  const id = validatedValue(teamIdSchema, teamId)
  const { data, error } = await supabase.rpc('set_favorite_team', {
    p_team_id: id,
  })
  if (error) throw new Error(errorMessage(error))
  if (!data) throw new Error('Account profile could not be loaded. Try again.')
  return withFavorite(data)
}

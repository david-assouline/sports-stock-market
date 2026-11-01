import { z } from 'zod'

/**
 * Shares of one random team in the gift each player gets once the invited
 * player makes their first trade (complete_referral grants it).
 */
export const INVITE_GIFT_SHARES = 25

/** Invite codes: 6 chars from an alphabet without look-alikes (no I, L, O, 0, 1). */
export const inviteCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/)

/** Private group codes share the /i/CODE links but have 8 characters. */
export const groupCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/)

/** Public site origin used in invite links. */
export function siteUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL || 'https://www.sportystocks.com'
  ).replace(/\/+$/, '')
}

export function inviteUrl(code: string): string {
  return `${siteUrl()}/i/${code}`
}

/** Mirrors public.public_username(): legacy usernames were emails. */
export function publicUsername(username: string): string {
  return username.includes('@')
    ? (username.split('@')[0] ?? username)
    : username
}

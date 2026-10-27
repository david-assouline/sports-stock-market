/**
 * Signed unsubscribe links for marketing email.
 *
 * A link carries the player's id and an HMAC of it, so it works without
 * signing in and cannot be forged for another player. The signing key is
 * derived from SUPABASE_SERVICE_ROLE_KEY (already set on Vercel and in
 * .env.local, never sent to clients) with a fixed purpose label, so no new
 * secret is needed. Rotating the service role key invalidates old links.
 *
 * No 'server-only' import: the win-back script under scripts/ signs links too.
 */

import { createHmac, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'

const PURPOSE = 'sporty-stocks/email-unsubscribe/v1'

export const unsubscribeParamsSchema = z.object({
  u: z.uuid(),
  t: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
})
export type UnsubscribeParams = z.infer<typeof unsubscribeParamsSchema>

export function unsubscribeSecret(): string | null {
  return process.env.SUPABASE_SERVICE_ROLE_KEY || null
}

export function signUnsubscribe(userId: string, secret: string): string {
  const key = createHmac('sha256', secret).update(PURPOSE).digest()
  return createHmac('sha256', key)
    .update(userId.toLowerCase())
    .digest('base64url')
}

export function verifyUnsubscribe(
  userId: string,
  token: string,
  secret: string
): boolean {
  const expected = Buffer.from(signUnsubscribe(userId, secret))
  const given = Buffer.from(token)
  return given.length === expected.length && timingSafeEqual(given, expected)
}

/** Parse ?u=&t= and check the signature. Returns the player id or null. */
export function verifiedUnsubscribeUser(
  input: { u?: unknown; t?: unknown },
  secret: string | null
): string | null {
  if (!secret) return null
  const parsed = unsubscribeParamsSchema.safeParse(input)
  if (!parsed.success) return null
  return verifyUnsubscribe(parsed.data.u, parsed.data.t, secret)
    ? parsed.data.u
    : null
}

/** Page link for people (asks to confirm, so link scanners can't unsubscribe). */
export function unsubscribePageUrl(
  appUrl: string,
  userId: string,
  secret: string
): string {
  const url = new URL('/unsubscribe', appUrl)
  url.searchParams.set('u', userId)
  url.searchParams.set('t', signUnsubscribe(userId, secret))
  return url.toString()
}

/** RFC 8058 one-click endpoint for the List-Unsubscribe header (POST only). */
export function unsubscribeOneClickUrl(
  appUrl: string,
  userId: string,
  secret: string
): string {
  const url = new URL('/api/unsubscribe', appUrl)
  url.searchParams.set('u', userId)
  url.searchParams.set('t', signUnsubscribe(userId, secret))
  return url.toString()
}

import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'

import { sendInviteEmail } from '@/lib/email/resend'
import { INVITE_GIFT_SHARES, inviteUrl, publicUsername } from '@/lib/referrals'
import { createAdminClient } from '@/lib/supabase/admin'

const bodySchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
})

/**
 * Emails an invite from the calling player to a friend.
 *
 * Called by the mobile app with the user's Supabase access token as a Bearer
 * token (same pattern as /api/account/delete). Limits: 10 invites per player
 * per 24h, and one email per address per 24h.
 */
export async function POST(request: NextRequest) {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) {
    return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  }

  const admin = createAdminClient()
  if (!admin) {
    console.error('[INVITE_EMAIL] Missing Supabase configuration')
    return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 })
  }

  // Verify the token with Supabase Auth; never trust a user id from the body.
  const { data: auth, error: authError } = await admin.auth.getUser(token)
  if (authError || !auth.user) {
    return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  }
  const userId = auth.user.id

  let json: unknown
  try {
    json = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
  const parsed = bodySchema.safeParse(json)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Enter a valid email address' },
      { status: 400 }
    )
  }
  const email = parsed.data.email

  const { data: inviter, error: inviterError } = await admin
    .from('users')
    .select('email, username, referral_code')
    .eq('id', userId)
    .maybeSingle()
  if (inviterError || !inviter) {
    console.error('[INVITE_EMAIL] Inviter lookup failed for', userId)
    return NextResponse.json(
      { error: 'Could not send the invite' },
      { status: 500 }
    )
  }

  const ownEmails = [auth.user.email, inviter.email]
    .filter((e): e is string => Boolean(e))
    .map((e) => e.toLowerCase())
  if (ownEmails.includes(email)) {
    return NextResponse.json(
      { error: "You can't invite yourself" },
      { status: 400 }
    )
  }

  const { error: reservationError } = await admin.rpc('reserve_invite_email', {
    p_inviter: userId,
    p_email: email,
  })
  if (reservationError) {
    return NextResponse.json(
      {
        error:
          reservationError.code === 'P0001'
            ? reservationError.message
            : 'Could not send the invite',
      },
      { status: reservationError.code === 'P0001' ? 429 : 500 }
    )
  }

  const result = await sendInviteEmail({
    toEmail: email,
    inviterName: publicUsername(inviter.username),
    code: inviter.referral_code,
    inviteLink: inviteUrl(inviter.referral_code),
    giftShares: INVITE_GIFT_SHARES,
  })

  if (!result.success) {
    // A failed delivery still consumes a send attempt, preventing retry storms.
    return NextResponse.json(
      { error: 'Could not send the invite' },
      { status: 500 }
    )
  }

  return NextResponse.json({ ok: true })
}

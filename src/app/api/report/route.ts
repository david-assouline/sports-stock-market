import { createClient } from '@supabase/supabase-js'
import { after, NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { sendPlayerReportNotification } from '@/lib/email/resend'
import type { Database } from '@/lib/supabase/types'

const payloadSchema = z.object({
  playerId: z.uuid(),
  reason: z.enum(['username', 'harassment', 'cheating', 'other']),
  details: z.string().trim().max(500).optional(),
})

/** Native player report: authenticate, save, notify the admin after response. */
export async function POST(request: NextRequest) {
  const token = request.headers
    .get('authorization')
    ?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!token)
    return NextResponse.json(
      { error: 'Please sign in again.' },
      { status: 401 }
    )
  const parsed = payloadSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success)
    return NextResponse.json(
      { error: 'Choose a reason. Details can be up to 500 characters.' },
      { status: 400 }
    )

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key)
    return NextResponse.json(
      { error: 'Reporting is temporarily unavailable.' },
      { status: 503 }
    )
  const admin = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: auth, error: authError } = await admin.auth.getUser(token)
  if (authError || !auth.user)
    return NextResponse.json(
      { error: 'Please sign in again.' },
      { status: 401 }
    )
  const user = auth.user
  const { playerId, reason, details } = parsed.data
  if (playerId === user.id)
    return NextResponse.json(
      { error: "You can't report yourself." },
      { status: 400 }
    )

  const { data: reported, error: reportedError } = await admin
    .from('users')
    .select('username')
    .eq('id', playerId)
    .maybeSingle()
  if (reportedError)
    return NextResponse.json(
      { error: 'Could not send the report. Try again.' },
      { status: 503 }
    )
  if (!reported)
    return NextResponse.json({ error: 'Player not found.' }, { status: 404 })

  const { count, error: countError } = await admin
    .from('player_reports')
    .select('id', { count: 'exact', head: true })
    .eq('reporter_id', user.id)
    .gte('created_at', new Date(Date.now() - 60 * 60_000).toISOString())
  if (countError)
    return NextResponse.json(
      { error: 'Could not send the report. Try again.' },
      { status: 503 }
    )
  if ((count ?? 0) >= 10)
    return NextResponse.json(
      { error: 'You have sent a lot of reports. Try again in an hour.' },
      { status: 429 }
    )

  const { error } = await admin.from('player_reports').insert({
    reporter_id: user.id,
    reported_id: playerId,
    reported_username: reported.username,
    reason,
    details: details || null,
  })
  if (error)
    return NextResponse.json(
      { error: 'Could not send the report. Try again.' },
      { status: 503 }
    )

  after(async () => {
    const { data: profile } = await admin
      .from('users')
      .select('username')
      .eq('id', user.id)
      .maybeSingle()
    await sendPlayerReportNotification({
      reporter: profile?.username ?? user.email ?? user.id,
      reportedUsername: reported.username,
      reportedId: playerId,
      reason,
      details,
    })
  })
  return NextResponse.json({ received: true })
}

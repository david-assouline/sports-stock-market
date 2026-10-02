import { createClient } from '@supabase/supabase-js'
import { after, NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { sendFeedbackNotification } from '@/lib/email/resend'
import type { Database } from '@/lib/supabase/types'

const payloadSchema = z.object({
  id: z.uuid(),
  message: z.string().trim().min(1).max(2000),
})

/** Native feedback: authenticate the caller, save once, notify after response. */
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
      { error: 'Write a message of 1–2,000 characters.' },
      { status: 400 }
    )

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key)
    return NextResponse.json(
      { error: 'Feedback is temporarily unavailable.' },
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
  const { id, message } = parsed.data
  const matches = async () => {
    const { data, error } = await admin
      .from('feedback')
      .select('user_id, message')
      .eq('id', id)
      .maybeSingle()
    if (error) return 'error'
    if (!data) return 'missing'
    return data.user_id === user.id && data.message === message
      ? 'same'
      : 'conflict'
  }
  const existing = await matches()
  if (existing === 'same') return NextResponse.json({ received: true })
  if (existing !== 'missing')
    return NextResponse.json(
      { error: 'Could not save feedback.' },
      { status: 409 }
    )

  const { count, error: countError } = await admin
    .from('feedback')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .gte('created_at', new Date(Date.now() - 60_000).toISOString())
  if (countError)
    return NextResponse.json(
      { error: 'Could not save feedback. Try again.' },
      { status: 503 }
    )
  if ((count ?? 0) >= 3)
    return NextResponse.json(
      { error: 'Please wait a minute before sending more feedback.' },
      { status: 429 }
    )

  const { error } = await admin.from('feedback').insert({
    id,
    user_id: user.id,
    message,
    page: 'mobile/profile',
  })
  if (error) {
    // A retry/concurrent request with the same id must never duplicate mail.
    if (error.code === '23505' && (await matches()) === 'same')
      return NextResponse.json({ received: true })
    return NextResponse.json(
      { error: 'Could not save feedback. Try again.' },
      { status: 503 }
    )
  }
  after(async () => {
    const { data: profile } = await admin
      .from('users')
      .select('username')
      .eq('id', user.id)
      .maybeSingle()
    await sendFeedbackNotification({
      username: profile?.username ?? 'Player',
      email: user.email ?? '',
      message,
      page: 'mobile/profile',
    })
  })
  return NextResponse.json({ received: true })
}

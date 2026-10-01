import { createClient } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'

import type { Database } from '@/lib/supabase/types'

/**
 * Deletes the calling user's account and all their data.
 *
 * Called by the mobile app (Profile → Delete account) with the user's
 * Supabase access token as a Bearer token. Removing an auth user needs the
 * service role, which must never ship in the app, so this stays server-side.
 * The work itself is one transaction: public.delete_user_account().
 */
export async function POST(request: NextRequest) {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) {
    return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) {
    console.error('[ACCOUNT_DELETE] Missing Supabase configuration')
    return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 })
  }

  const admin = createClient<Database>(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // Verify the token with Supabase Auth; never trust a user id from the body.
  const { data, error: authError } = await admin.auth.getUser(token)
  if (authError || !data.user) {
    return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  }

  const { error } = await admin.rpc('delete_user_account', {
    p_user_id: data.user.id,
  })
  if (error) {
    console.error('[ACCOUNT_DELETE] Failed for', data.user.id, error.message)
    return NextResponse.json(
      {
        error: 'Could not delete your account. Email support@sportystocks.com.',
      },
      { status: 500 }
    )
  }

  return NextResponse.json({ deleted: true })
}

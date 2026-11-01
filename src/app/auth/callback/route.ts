import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  // Same-site paths only. "//evil.com", "/\evil.com" or "@evil.com" would be
  // joined onto the host below and send the newly signed-in player elsewhere.
  const requested = searchParams.get('next') ?? '/'
  const next =
    requested.startsWith('/') && !/^\/[/\\]/.test(requested) ? requested : '/'

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      // The handle_new_user trigger creates the profile row when the auth
      // user is inserted, so there is nothing to create here. (A fallback
      // insert used to live here, with a 10,000 starting balance.)
      const forwardedHost = request.headers.get('x-forwarded-host')
      const isLocalEnv = process.env.NODE_ENV === 'development'
      if (isLocalEnv) {
        return NextResponse.redirect(`${origin}${next}`)
      } else if (forwardedHost) {
        return NextResponse.redirect(`https://${forwardedHost}${next}`)
      } else {
        return NextResponse.redirect(`${origin}${next}`)
      }
    }
  }

  // Return the user to an error page with instructions
  return NextResponse.redirect(`${origin}/sign-in?error=auth_callback_error`)
}

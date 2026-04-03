import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/dashboard'

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      // Check if user profile exists in our users table
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (user) {
        // Check if user exists in our database
        const { data: existingUser } = await supabase
          .from('users')
          .select('id')
          .eq('id', user.id)
          .single()

        // If user doesn't exist, create their profile
        if (!existingUser) {
          // Generate username from metadata or create a temporary one
          const providedUsername = user.user_metadata?.username as
            | string
            | undefined
          const needsOnboarding = !providedUsername

          // If no username provided, generate a temporary one from email
          const username =
            providedUsername ||
            `user_${
              user.email
                ?.split('@')[0]
                ?.replace(/[^a-z0-9]/gi, '')
                .slice(0, 10) || 'new'
            }_${user.id.slice(0, 6)}`

          // Use service role client to bypass RLS for profile creation —
          // auth.uid() may not be available yet during the callback exchange
          const serviceClient = createServiceClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!
          )
          const { error: insertError } = await serviceClient
            .from('users')
            .insert({
              id: user.id,
              email: user.email || '',
              username,
              balance: 10000,
              deposits: 10000,
            })

          if (insertError) {
            console.error(
              '[auth/callback] Failed to create user profile:',
              insertError
            )
          }

          // If no username was provided (e.g., Google OAuth), redirect to onboarding
          if (needsOnboarding) {
            const forwardedHost = request.headers.get('x-forwarded-host')
            const isLocalEnv = process.env.NODE_ENV === 'development'
            if (isLocalEnv) {
              return NextResponse.redirect(`${origin}/onboarding`)
            } else if (forwardedHost) {
              return NextResponse.redirect(
                `https://${forwardedHost}/onboarding`
              )
            } else {
              return NextResponse.redirect(`${origin}/onboarding`)
            }
          }
        }
      }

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

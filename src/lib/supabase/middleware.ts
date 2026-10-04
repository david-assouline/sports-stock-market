import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Do not run code between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Define public routes that don't require authentication
  const publicRoutes = [
    '/',
    '/app',
    '/i',
    '/delete-account',
    '/sign-in',
    '/auth/callback',
    '/privacy',
    '/terms',
    '/contact',
  ]

  // Public route prefixes accessible without authentication (SEO-critical pages)
  const publicPrefixes = [
    '/sign-in',
    '/teams',
    '/about',
    '/how-to-play',
    '/learn',
    '/glossary',
    '/compare',
    '/delete-account',
    '/api/cron',
    '/api/webhooks',
    // Mobile app endpoints authenticate with a Bearer token themselves.
    '/api/account',
    '/api/feedback',
    '/api/invite',
    '/api/report',
    // Invite landing pages (/i/CODE).
    '/i/',
    '/sitemap',
    '/robots',
    '/.well-known',
  ]

  const isPublicRoute =
    publicRoutes.includes(request.nextUrl.pathname) ||
    publicPrefixes.some((prefix) => request.nextUrl.pathname.startsWith(prefix))

  if (!user && !isPublicRoute) {
    // No user and trying to access protected route, redirect to sign-in
    const url = request.nextUrl.clone()
    url.pathname = '/sign-in'
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

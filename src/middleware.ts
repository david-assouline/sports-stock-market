import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'

const isPublicRoute = createRouteMatcher(['/login(.*)', '/signup(.*)', '/'])

const isAdminRoute = createRouteMatcher(['/admin(.*)'])

export default clerkMiddleware(async (auth, request) => {
  // Protect all routes except public ones
  if (!isPublicRoute(request)) {
    await auth.protect()
  }

  // Additional admin check (you'll need to set this in Clerk metadata)
  if (isAdminRoute(request)) {
    const { userId, sessionClaims } = await auth()

    if (!userId) {
      return Response.redirect(new URL('/login', request.url))
    }

    // Check if user has admin role in Clerk metadata
    const isAdmin = sessionClaims?.metadata?.role === 'admin'
    if (!isAdmin) {
      return Response.redirect(new URL('/market', request.url))
    }
  }
})

export const config = {
  matcher: [
    // Skip Next.js internals and static files
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
}

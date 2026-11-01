import type { NextConfig } from 'next'

// Content security policy, in report-only mode from 2026-11-01: violations go
// to /api/csp-report (Vercel logs) and nothing is blocked yet. Switch the
// header name to Content-Security-Policy once the reports are clean. Inline
// scripts stay allowed: Next's bootstrap and JSON-LD are inline, and nonces
// would make every cached page render per request.
const supabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
  : ''
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://www.googletagmanager.com https://*.google-analytics.com",
  "font-src 'self' data:",
  `connect-src 'self' ${supabaseOrigin} https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com`,
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  'report-uri /api/csp-report',
  'report-to csp',
].join('; ')

const nextConfig: NextConfig = {
  typescript: {
    // Show type errors during development and fail build on errors
    ignoreBuildErrors: false,
  },
  async redirects() {
    return [
      // One host for search engines: www goes to the apex domain. First, so
      // old www links still reach the redirects below. /.well-known stays on
      // www: Android and iOS refuse redirects when verifying app links, so the
      // www invite links would open the browser instead of the app.
      {
        source: '/:path((?!\\.well-known/).*)',
        has: [{ type: 'host', value: 'www.sportystocks.com' }],
        destination: 'https://sportystocks.com/:path*',
        permanent: true,
      },
      // Sport pages moved from league codes to sport names on 2026-11-01
      // (/teams/nhl/tor is now /teams/hockey/tor), so search results and old
      // links land on the same page.
      ...(
        [
          ['nfl', 'football'],
          ['nhl', 'hockey'],
          ['nba', 'basketball'],
          ['mlb', 'baseball'],
        ] as const
      ).flatMap(([code, name]) =>
        ['teams', 'compare'].map((section) => ({
          source: `/${section}/${code}/:path*`,
          destination: `/${section}/${name}/:path*`,
          permanent: true,
        }))
      ),
      // The logged-in web app was retired on 2026-10-01 in favour of the native
      // app. Old links and bookmarks land on the download page.
      ...[
        '/sign-up',
        '/sign-up/:path*',
        '/dashboard',
        '/market',
        '/portfolio',
        '/portfolio/:path*',
        '/leaderboard',
        '/settings',
        '/onboarding',
        '/offline',
        '/account/:path*',
      ].map((source) => ({ source, destination: '/app', permanent: false })),
      // Glossary slug renamed with the "play money" wording removal.
      {
        source: '/glossary/play-money-trading',
        destination: '/glossary/trading-with-sporty-coins',
        permanent: true,
      },
    ]
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          // Production only: next dev needs eval and a websocket.
          ...(process.env.NODE_ENV === 'production'
            ? [
                {
                  key: 'Content-Security-Policy-Report-Only',
                  value: contentSecurityPolicy,
                },
                { key: 'Reporting-Endpoints', value: 'csp="/api/csp-report"' },
              ]
            : []),
        ],
      },
      {
        source: '/.well-known/assetlinks.json',
        headers: [{ key: 'Content-Type', value: 'application/json' }],
      },
      {
        // iOS universal links. No file extension, so the type must be set here.
        source: '/.well-known/apple-app-site-association',
        headers: [{ key: 'Content-Type', value: 'application/json' }],
      },
    ]
  },
}

export default nextConfig

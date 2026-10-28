import type { NextConfig } from 'next'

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
      {
        source: '/teams/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=3600, stale-while-revalidate=86400',
          },
        ],
      },
      {
        source: '/glossary/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=86400, stale-while-revalidate=604800',
          },
        ],
      },
      {
        source: '/compare/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=3600, stale-while-revalidate=86400',
          },
        ],
      },
    ]
  },
}

export default nextConfig

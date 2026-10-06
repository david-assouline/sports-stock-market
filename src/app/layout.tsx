import type { Metadata, Viewport } from 'next'
import { Onest } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'
import { Suspense } from 'react'
import { Toaster } from '@/components/ui/sonner'
import { LoadingSpinner } from '@/components/loading-spinner'
import { GoogleAnalytics } from '@/components/google-analytics'
import { APP_STORE_URL } from '@/lib/config/app-links'

// Website typography: Onest for copy and numbers (owner-approved).
const onest = Onest({
  variable: '--font-onest',
  subsets: ['latin'],
})

const appStoreId = APP_STORE_URL?.match(/id(\d+)/)?.[1]

// Static on purpose: reading request headers here would make every page
// dynamic and uncacheable. The dev subdomain gets its noindex from the proxy
// (X-Robots-Tag) instead.
export const metadata: Metadata = {
  metadataBase: new URL('https://sportystocks.com'),
  title: {
    default:
      'Sporty Stocks: Your teams. Your portfolio. | Sports Stock Market Game',
    template: '%s | Sports Stock Market',
  },
  description:
    'Your teams. Your portfolio. Buy shares in teams across all major sports with 1,000 Sporty Coins. Every share pays 100 SC if your team wins the championship. Free to play.',
  keywords: [
    'sports stock market',
    'sports stocks',
    'sport stocks',
    'sports teams stocks',
    'sport stock',
    'sporty trader',
    'sporty trades',
    'trade sports teams',
    'sports team shares',
    'fantasy stock market',
  ],
  authors: [{ name: 'Sporty Stocks' }],
  creator: 'Sporty Stocks',
  publisher: 'Sporty Stocks',
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    siteName: 'Sports Stock Market by Sporty Stocks',
    title: 'Sports Stock Market - Trade Team Shares in Every Major Sport',
    description:
      'Buy shares in your teams with 1,000 Sporty Coins. Every share pays 100 SC if they win the championship. Free to play.',
    images: [
      {
        url: '/assets/meta-img.png',
        width: 1200,
        height: 630,
        alt: 'Sporty Stocks - Sports Stock Market Game',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Sports Stock Market - Trade Team Shares in Every Major Sport',
    description:
      'Buy shares in your teams. Every share pays 100 SC if they win the championship. Free to play.',
    images: ['/assets/meta-img.png'],
    creator: '@sportystocks',
  },
  // Search Console / Bing Webmaster Tools ownership tags, set in Vercel env.
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION,
    other: process.env.BING_SITE_VERIFICATION
      ? { 'msvalidate.01': process.env.BING_SITE_VERIFICATION }
      : undefined,
  },
  // Safari's Smart App Banner, once the App Store listing is live.
  other: appStoreId ? { 'apple-itunes-app': `app-id=${appStoreId}` } : {},
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0C0E14',
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    // The marketing site uses the brand's graphite (dark) theme.
    <html lang="en" className="dark">
      <body className={`font-sans antialiased ${onest.variable}`}>
        <GoogleAnalytics />
        <Suspense fallback={<LoadingSpinner />}>
          {children}
          <Analytics />
        </Suspense>
        <Toaster />
      </body>
    </html>
  )
}

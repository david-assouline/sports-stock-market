import type { Metadata, Viewport } from 'next'
import { headers } from 'next/headers'
import { Martian_Mono, Onest } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'
import { Suspense } from 'react'
import { Toaster } from '@/components/ui/sonner'
import { LoadingSpinner } from '@/components/loading-spinner'
import { GoogleAnalytics } from '@/components/google-analytics'
import { CapacitorAuthListener } from '@/components/capacitor-auth-listener'
import { CapacitorLinkHandler } from '@/components/capacitor-link-handler'

// Brand book type: Onest for everything, Martian Mono for tickers and overlines.
const onest = Onest({
  variable: '--font-onest',
  subsets: ['latin'],
})

const martianMono = Martian_Mono({
  variable: '--font-martian-mono',
  subsets: ['latin'],
})

export async function generateMetadata(): Promise<Metadata> {
  const headersList = await headers()
  const host = headersList.get('host') || ''
  const isDevSubdomain = host.startsWith('dev.')

  return {
    metadataBase: new URL('https://sportystocks.com'),
    title: {
      default:
        'Sporty Stocks: Your teams, your colors | Sports Stock Market Game',
      template: '%s | Sports Stock Market',
    },
    description:
      'Your teams, your colors. Buy shares in NFL, NBA, NHL and MLB teams with 1,000 Sporty Coins of play money. Every share pays 100 SC if your team wins the title. Free, no real money.',
    keywords: [
      'sports stock market',
      'sports stocks',
      'sport stocks',
      'sports teams stocks',
      'sport stock',
      'sporty trader',
      'sporty trader nhl',
      'sporty trades',
      'NFL stock market',
      'NHL stock market',
      'NBA stock market',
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
    robots: isDevSubdomain
      ? { index: false, follow: false }
      : {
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
      url: 'https://sportystocks.com',
      siteName: 'Sports Stock Market by Sporty Stocks',
      title: 'Sports Stock Market - Trade NFL, NHL & NBA Team Shares',
      description:
        'Buy shares in your teams with 1,000 Sporty Coins of play money. Every share pays 100 SC if they win the title. Free, no real money.',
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
      title: 'Sports Stock Market - Trade NFL, NHL & NBA Team Shares',
      description:
        'Buy shares in your teams with play money. Every share pays 100 SC if they win the title. Free on iOS and Android.',
      images: ['/assets/meta-img.png'],
      creator: '@sportystocks',
    },
    verification: {
      // Add your verification codes when available
      // google: 'your-google-verification-code',
      // yandex: 'your-yandex-verification-code',
    },
  }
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
      <body
        className={`font-sans antialiased ${onest.variable} ${martianMono.variable}`}
      >
        <GoogleAnalytics />
        <Suspense fallback={<LoadingSpinner />}>
          {children}
          <Analytics />
        </Suspense>
        <Toaster />
        <CapacitorAuthListener />
        <CapacitorLinkHandler />
      </body>
    </html>
  )
}

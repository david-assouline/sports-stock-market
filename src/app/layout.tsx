import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'
import { Suspense } from 'react'
import { ClerkProvider } from '@clerk/nextjs'
import { dark } from '@clerk/themes'
import { Toaster } from '@/components/ui/sonner'
import { LoadingSpinner } from '@/components/loading-spinner'
import { GoogleAnalytics } from '@/components/google-analytics'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  metadataBase: new URL('https://sportystocks.com'),
  title: {
    default:
      'Sporty Stocks - Sports Stock Market Game | Trade Sports Team Shares',
    template: '%s | Sporty Stocks',
  },
  description:
    'The sports based stock market for Sports teams. Trade Sports team shares like real stocks. Earn dividends on wins and cash out $100 per share when your team wins the championship. Invest in your favorite teams today.',
  keywords: [
    'sports based stock market',
    'Sports stock market game',
    'Sports team shares trading',
    'sports stock market',
    'Sports fantasy stocks',
    'trade Sports teams',
    'Sports shares game',
    'Sports team investment',
    'sports trading platform',
  ],
  authors: [{ name: 'Sporty Stocks' }],
  creator: 'Sporty Stocks',
  publisher: 'Sporty Stocks',
  icons: {
    icon: '/favicon.ico',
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
    url: 'https://sportystocks.com',
    siteName: 'Sporty Stocks',
    title:
      'Sporty Stocks - Sports Stock Market Game | Trade Sports Team Shares',
    description:
      'Join the Sports stock market game. Buy and trade shares of your favorite Sports teams. Earn dividends on wins and cash out $100 per share when your team wins the championship.',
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
    title:
      'Sporty Stocks - Sports Stock Market Game | Trade Sports Team Shares',
    description:
      'Buy and trade shares of Sports teams. Earn dividends on wins and cash out $100 per share when your team wins the championship.',
    images: ['/assets/meta-img.png'],
    creator: '@sportystocks',
  },
  verification: {
    // Add your verification codes when available
    // google: 'your-google-verification-code',
    // yandex: 'your-yandex-verification-code',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <ClerkProvider
      appearance={{
        baseTheme: dark,
        variables: { colorPrimary: '#3b82f6' },
      }}
    >
      <html lang="en" className="dark">
        <body
          className={`font-sans ${geistSans.variable} ${geistMono.variable}`}
        >
          <GoogleAnalytics />
          <Suspense fallback={<LoadingSpinner />}>
            {children}
            <Analytics />
          </Suspense>
          <Toaster />
        </body>
      </html>
    </ClerkProvider>
  )
}

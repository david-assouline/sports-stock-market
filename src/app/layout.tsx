import type { Metadata, Viewport } from 'next'
import { headers } from 'next/headers'
import { Geist, Geist_Mono } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'
import { Suspense } from 'react'
import { Toaster } from '@/components/ui/sonner'
import { LoadingSpinner } from '@/components/loading-spinner'
import { GoogleAnalytics } from '@/components/google-analytics'
import { CapacitorAuthListener } from '@/components/capacitor-auth-listener'
import { CapacitorLinkHandler } from '@/components/capacitor-link-handler'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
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
        'Sports Stock Market - Trade NFL, NHL & NBA Team Shares | Sporty Stocks',
      template: '%s | Sports Stock Market',
    },
    description:
      'The #1 sports stock market. Trade NFL, NHL, and NBA team shares like real stocks. Free to play with $10,000 virtual money. Win $100 per share when your team wins the championship.',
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
        'The sports stock market where you trade team shares like real stocks. Free to play with $10,000 virtual money. Win $100 per share when your team wins.',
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
        'The sports stock market where you trade team shares like real stocks. Free to play. Win $100 per share when your team wins.',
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
  maximumScale: 1,
  userScalable: false,
  themeColor: '#000000',
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                if (navigator.userAgent.indexOf('Android') > -1) {
                   document.documentElement.classList.add('android-native');
                   
                   var setSafeArea = function() {
                     var root = document.documentElement;
                     var top = getComputedStyle(root).getPropertyValue('--safe-area-inset-top');
                     if (!top || top === '0px' || top === '') {
                        root.style.setProperty('--safe-area-top', '32px');
                     }
                   };
                   
                   if (document.readyState === 'complete') {
                     setSafeArea();
                   } else {
                     window.addEventListener('load', setSafeArea);
                   }
                   setTimeout(setSafeArea, 500);
                }
              })();
            `,
          }}
        />
      </head>
      <body className={`font-sans ${geistSans.variable} ${geistMono.variable}`}>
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

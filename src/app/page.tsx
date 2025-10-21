import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { TickerBarWrapper } from '@/components/ticker-bar-wrapper'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Home - Sports Based Stock Market for NFL Teams',
  description:
    'The sports based stock market where you trade NFL team shares like real stocks. Invest in your favorite teams, earn dividends on wins, and cash out $100 per share when your team wins the championship.',
  alternates: {
    canonical: 'https://sportystocks.com',
  },
  openGraph: {
    title: 'Sporty Stocks - Sports Based Stock Market for NFL Teams',
    description:
      'Trade NFL team shares like real stocks. Invest in your favorite teams, earn dividends on wins, and cash out $100 per share when your team wins the championship.',
    url: 'https://sportystocks.com',
    type: 'website',
  },
}

export default async function HomePage() {
  const { userId } = await auth()

  // If user is authenticated, redirect to home
  if (userId) {
    redirect('/dashboard')
  }

  // Structured Data for SEO
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': 'https://sportystocks.com/#organization',
        name: 'Sporty Stocks',
        url: 'https://sportystocks.com',
        logo: {
          '@type': 'ImageObject',
          url: 'https://sportystocks.com/logo.png',
        },
        sameAs: [
          // Add your social media URLs when available
          // 'https://twitter.com/sportystocks',
          // 'https://facebook.com/sportystocks',
        ],
      },
      {
        '@type': 'WebApplication',
        '@id': 'https://sportystocks.com/#webapp',
        name: 'Sporty Stocks',
        url: 'https://sportystocks.com',
        description:
          'The sports based stock market for NFL teams. Trade NFL team shares like real stocks, earn dividends on wins, and cash out when your team wins the championship. Invest in your favorite teams today.',
        applicationCategory: 'GameApplication',
        operatingSystem: 'Web',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        featureList: [
          'Trade NFL team shares like real stocks',
          'Earn $2 dividends per regular season win',
          '$100 payout per share for championship winners',
          'Real-time market prices',
          'All 32 NFL teams available',
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': 'https://sportystocks.com/#faq',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'How do I buy team shares?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Purchase shares of NFL teams you believe will perform well during the season. Prices fluctuate based on win probability and market demand.',
            },
          },
          {
            '@type': 'Question',
            name: 'How do I earn dividends?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Collect $2 per share for every regular season game your teams win. The more they win, the more you earn.',
            },
          },
          {
            '@type': 'Question',
            name: 'Can I trade shares anytime?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Yes, buy and sell shares throughout the season. Profit from price movements as team performance changes.',
            },
          },
          {
            '@type': 'Question',
            name: 'What happens if my team wins the championship?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'If your team wins the Big Game, each share pays out $100. Pick the champion and maximize your returns.',
            },
          },
        ],
      },
    ],
  }

  return (
    <>
      {/* JSON-LD Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-background to-muted/20 py-12 overflow-x-hidden">
        {/* Live Market Ticker - Full width */}
        <aside className="w-full mb-6" aria-label="Live NFL team prices">
          <div className="overflow-hidden border-y border-border">
            <TickerBarWrapper />
          </div>
        </aside>

        <main className="container flex max-w-5xl flex-col items-center gap-12 px-4 text-center">
          {/* Hero Section */}
          <section
            className="flex flex-col items-center gap-6"
            aria-labelledby="hero-heading"
          >
            <h1
              id="hero-heading"
              className="text-balance text-5xl font-bold tracking-tight sm:text-6xl lg:text-7xl"
            >
              Sporty Stocks
            </h1>
            <p className="text-pretty text-lg text-muted-foreground sm:text-xl max-w-2xl">
              The sports based stock market for NFL teams. Trade NFL team shares
              like real stocks. Earn $2 per regular season win and cash out $100
              per share when your team wins the Big Game.
            </p>

            <nav
              className="flex flex-col gap-4 sm:flex-row"
              aria-label="Primary actions"
            >
              <Button asChild size="lg">
                <Link href="/sign-up">Get Started</Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/sign-in">Sign In</Link>
              </Button>
            </nav>
          </section>

          {/* Stats Grid */}
          <section
            className="grid gap-8 sm:grid-cols-3 w-full max-w-3xl"
            aria-label="Key platform features"
          >
            <article className="flex flex-col gap-2">
              <strong className="text-4xl font-bold">$100</strong>
              <p className="text-sm text-muted-foreground">
                Per Share Big Game Payout
              </p>
            </article>
            <article className="flex flex-col gap-2">
              <strong className="text-4xl font-bold">$2</strong>
              <p className="text-sm text-muted-foreground">
                Dividend Per Regular Season Win
              </p>
            </article>
            <article className="flex flex-col gap-2">
              <strong className="text-4xl font-bold">32 Teams</strong>
              <p className="text-sm text-muted-foreground">
                All NFL Teams Available
              </p>
            </article>
          </section>

          {/* How It Works Section */}
          <section
            className="w-full max-w-3xl mt-8"
            aria-labelledby="how-it-works-heading"
          >
            <h2 id="how-it-works-heading" className="text-3xl font-bold mb-8">
              How It Works
            </h2>
            <div className="grid gap-6 sm:grid-cols-2 text-left">
              <article className="flex flex-col gap-2 p-6 rounded-lg border bg-card">
                <h3 className="text-xl font-semibold">1. Buy Team Shares</h3>
                <p className="text-sm text-muted-foreground">
                  Purchase shares of NFL teams you believe will perform well
                  during the season. Prices fluctuate based on market demand.
                </p>
              </article>
              <article className="flex flex-col gap-2 p-6 rounded-lg border bg-card">
                <h3 className="text-xl font-semibold">2. Earn Dividends</h3>
                <p className="text-sm text-muted-foreground">
                  Collect $2 per share for every regular season game your teams
                  win. The more they win, the more you earn.
                </p>
              </article>
              <article className="flex flex-col gap-2 p-6 rounded-lg border bg-card">
                <h3 className="text-xl font-semibold">3. Trade Anytime</h3>
                <p className="text-sm text-muted-foreground">
                  Buy and sell shares throughout the season. Profit from price
                  movements as team performance changes.
                </p>
              </article>
              <article className="flex flex-col gap-2 p-6 rounded-lg border bg-card">
                <h3 className="text-xl font-semibold">4. Big Game Jackpot</h3>
                <p className="text-sm text-muted-foreground">
                  If your team wins the Big Game, each share pays out $100. Pick
                  the champion and maximize your returns.
                </p>
              </article>
            </div>
          </section>
        </main>
      </div>
    </>
  )
}

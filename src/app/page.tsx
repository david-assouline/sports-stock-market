import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { Button } from '@/components/ui/button'
import { TickerBarWrapper } from '@/components/ticker-bar-wrapper'
import { LandingInteractiveChart } from '@/components/landing-interactive-chart'
import { LandingRecentTrades } from '@/components/landing-recent-trades'
import { LandingTopTraders } from '@/components/landing-top-traders'
import { LandingLiveActivity } from '@/components/landing-live-activity'
import { LandingFeatureComparison } from '@/components/landing-feature-comparison'
import { LandingFAQ } from '@/components/landing-faq'
import { LandingFooter } from '@/components/landing-footer'
import { getTeamsWithPricing } from '@/app/market/actions'
import type { Metadata } from 'next'
import { Gift } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Home - Sports Based Stock Market for NFL & NHL Teams',
  description:
    'The sports based stock market where you trade NFL and NHL team shares like real stocks. Invest in your favorite teams, earn dividends on wins, and cash out $100 per share when your team wins the championship.',
  alternates: {
    canonical: 'https://sportystocks.com',
  },
  openGraph: {
    title: 'Sporty Stocks - Sports Based Stock Market for NFL & NHL Teams',
    description:
      'Trade NFL and NHL team shares like real stocks. Invest in your favorite teams, earn dividends on wins, and cash out $100 per share when your team wins the championship.',
    url: 'https://sportystocks.com',
    type: 'website',
    images: [
      {
        url: '/assets/meta-img.png',
        width: 1200,
        height: 630,
        alt: 'Sporty Stocks - Sports Based Stock Market for NFL & NHL Teams',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Sporty Stocks - Sports Based Stock Market for NFL & NHL Teams',
    description:
      'Trade NFL and NHL team shares like real stocks. Invest in your favorite teams, earn dividends on wins, and cash out $100 per share when your team wins the championship.',
    images: ['/assets/meta-img.png'],
  },
}

export default async function HomePage() {
  const { userId } = await auth()

  // If user is authenticated, redirect to dashboard
  if (userId) {
    redirect('/dashboard')
  }

  // Get Kansas City Chiefs data for the interactive chart
  const teams = await getTeamsWithPricing()
  const chiefs = teams.find((team) => team.abbreviation === 'KC')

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
        sameAs: [],
      },
      {
        '@type': 'WebApplication',
        '@id': 'https://sportystocks.com/#webapp',
        name: 'Sporty Stocks',
        url: 'https://sportystocks.com',
        description:
          'The sports based stock market for NFL and NHL teams. Trade team shares like real stocks, earn dividends on wins, and cash out when your team wins the championship. Invest in your favorite teams today.',
        applicationCategory: 'GameApplication',
        operatingSystem: 'Web',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        featureList: [
          'Trade NFL and NHL team shares like real stocks',
          'Earn dividends per regular season win (NFL: $2.00, NHL: $0.35)',
          '$100 payout per share for championship winners',
          'Real-time market prices',
          'All 32 NFL teams and 32 NHL teams available',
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
              text: 'Purchase shares of NFL and NHL teams you believe will perform well during the season. Prices fluctuate based on win probability and market demand.',
            },
          },
          {
            '@type': 'Question',
            name: 'How do I earn dividends?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Earn dividends per share for every regular season game your teams win. NFL teams pay $2.00 per win, NHL teams pay $0.35 per win. The more they win, the more you earn.',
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

      {/* Live Market Ticker - Sticky at Top */}
      <aside
        className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60"
        aria-label="Live NFL and NHL team prices"
      >
        <div className="overflow-hidden">
          <TickerBarWrapper />
        </div>
      </aside>

      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-background to-muted/20 py-12 overflow-x-hidden">
        <main className="container flex max-w-6xl flex-col items-center gap-12 px-4 text-center w-full min-w-0">
          {/* Hero Section */}
          <section
            className="flex flex-col items-center gap-6 pt-8"
            aria-labelledby="hero-heading"
          >
            <h1
              id="hero-heading"
              className="flex items-center justify-center text-balance text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl"
            >
              <Image
                src="/assets/white-logo.svg"
                alt="Sporty Stocks"
                width={400}
                height={100}
                priority
                className="h-20 w-auto sm:h-24 lg:h-28 mr-4"
              />
              Sporty Stocks
            </h1>
            <p className="text-pretty text-lg text-muted-foreground sm:text-xl max-w-2xl">
              Sports stock market investing game for sports teams. Trade team
              shares, earn virtual dividends, and compete with friends.
            </p>

            {/* Social Proof Badge */}
            <div className="flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-sm font-medium">
              <Gift className="h-4 w-4" />
              <span>$10,000 Play Money For New Accounts</span>
            </div>

            <nav
              className="flex flex-col gap-4 sm:flex-row"
              aria-label="Primary actions"
            >
              <Button asChild size="lg" className="text-lg px-8">
                <Link href="/sign-up">Get Started Now - It&apos;s Free</Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/sign-in">Sign In</Link>
              </Button>
            </nav>
          </section>

          {/* Interactive Chart */}
          {chiefs && (
            <section className="w-full max-w-3xl">
              <LandingInteractiveChart
                teamId={chiefs.id}
                teamName={chiefs.city}
                teamTicker={chiefs.abbreviation}
                teamColor={chiefs.color}
                currentPrice={chiefs.currentPrice}
              />
            </section>
          )}

          {/* Recent Trades + Top Traders - Side by Side */}
          <section className="w-full grid gap-6 lg:grid-cols-2 min-w-0">
            <LandingRecentTrades />
            <LandingTopTraders />
          </section>

          {/* How It Works Section */}
          <section
            className="w-full max-w-3xl"
            aria-labelledby="how-it-works-heading"
          >
            <h2 id="how-it-works-heading" className="text-3xl font-bold mb-8">
              How It Works
            </h2>
            <div className="grid gap-6 sm:grid-cols-2 text-left">
              <article className="flex flex-col gap-2 p-6 rounded-lg border bg-card">
                <h3 className="text-xl font-semibold">1. Buy Team Shares</h3>
                <p className="text-sm text-muted-foreground">
                  Purchase shares of NFL and NHL teams you believe will perform
                  well during the season. Prices fluctuate based on market
                  demand.
                </p>
              </article>
              <article className="flex flex-col gap-2 p-6 rounded-lg border bg-card">
                <h3 className="text-xl font-semibold">2. Earn Dividends</h3>
                <div className="rounded-md border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="px-3 py-2 text-left font-semibold">
                          Sport
                        </th>
                        <th className="px-3 py-2 text-right font-semibold">
                          Per Win
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b">
                        <td className="px-3 py-2 text-muted-foreground">
                          🏈 NFL
                        </td>
                        <td className="px-3 py-2 text-right font-medium">
                          $2.00
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2 text-muted-foreground">
                          🏒 NHL
                        </td>
                        <td className="px-3 py-2 text-right font-medium">
                          $0.35
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </article>
              <article className="flex flex-col gap-2 p-6 rounded-lg border bg-card">
                <h3 className="text-xl font-semibold">3. Trade Anytime</h3>
                <p className="text-sm text-muted-foreground">
                  Buy and sell shares throughout the season. Profit from price
                  movements as team performance changes.
                </p>
              </article>
              <article className="flex flex-col gap-2 p-6 rounded-lg border bg-card">
                <h3 className="text-xl font-semibold">
                  4. Championship Jackpot
                </h3>
                <p className="text-sm text-muted-foreground">
                  If your team wins their league&#39;s championship, cash out
                  $100 in virtual money. Pick the champion and maximize your
                  returns.
                </p>
              </article>
            </div>
          </section>

          {/* Feature Comparison */}
          <LandingFeatureComparison />

          {/* FAQ Section */}
          <LandingFAQ />

          {/* Final CTA Section */}
          <section className="w-full max-w-2xl space-y-6 rounded-lg border bg-card p-8 md:p-12">
            <h2 className="text-3xl font-bold">Ready to Start Playing?</h2>
            <p className="text-lg text-muted-foreground">
              Play with thousands of sports fans on Sporty Stocks. Get $10,000
              play money to start trading.
            </p>
            <Button
              asChild
              size="lg"
              className="w-full sm:w-auto text-lg px-12"
            >
              <Link href="/sign-up">Get Started Now - It&apos;s Free</Link>
            </Button>
          </section>
        </main>

        {/* Live Activity Feed - Floating Widget */}
        <LandingLiveActivity />
      </div>

      {/* Footer */}
      <LandingFooter />
    </>
  )
}

import { createClient } from '@/lib/supabase/server'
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
import { Gift, Gamepad2, ShieldCheck } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Sports Stock Market Game - Free to Play | NFL, NHL & NBA Teams',
  description:
    'Free sports stock market game. Trade NFL, NHL, and NBA team shares with $10,000 play money. No real money, safe for all ages. Win $100 per share when your team wins the championship.',
  alternates: {
    canonical: 'https://sportystocks.com',
  },
  openGraph: {
    title: 'Sports Stock Market Game - Free Fantasy Trading Game',
    description:
      'Free fantasy game where you trade sports team shares with play money. 94 NFL, NHL, and NBA teams. No real money involved. Safe for all ages.',
    url: 'https://sportystocks.com',
    type: 'website',
    images: [
      {
        url: '/assets/meta-img.png',
        width: 1200,
        height: 630,
        alt: 'Sporty Stocks - Free Sports Stock Market Game',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Sports Stock Market Game - Free to Play | Sporty Stocks',
    description:
      'Free fantasy game to trade NFL, NHL & NBA team shares. 100% play money, no real money. Safe for all ages. Win $100 per share when your team wins.',
    images: ['/assets/meta-img.png'],
  },
}

export default async function HomePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // If user is authenticated, redirect to dashboard
  if (user) {
    redirect('/dashboard')
  }

  // Get Montreal Canadiens data for the interactive chart
  const teams = await getTeamsWithPricing()
  console.log('[LANDING] Teams fetched:', teams.length, 'teams')
  console.log(
    '[LANDING] NHL teams:',
    teams.filter((t) => t.sport === 'NHL').map((t) => t.abbreviation)
  )
  const canadiens = teams.find((team) => team.abbreviation === 'MTL')
  console.log('[LANDING] Canadiens found:', !!canadiens, canadiens)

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
        '@type': 'VideoGame',
        '@id': 'https://sportystocks.com/#game',
        name: 'Sporty Stocks - The Sports Stock Market',
        alternateName: 'Sports Stock Market',
        description:
          'The sports stock market where you trade NFL, NHL, and NBA team shares like real stocks. Buy and sell team shares with play money based on real championship odds.',
        genre: [
          'Sports',
          'Simulation',
          'Strategy',
          'Educational',
          'Stock Market',
        ],
        gamePlatform: 'Web Browser',
        playMode: 'MultiPlayer',
        numberOfPlayers: {
          '@type': 'QuantitativeValue',
          minValue: 1,
        },
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
          availability: 'https://schema.org/InStock',
        },
      },
      {
        '@type': 'HowTo',
        '@id': 'https://sportystocks.com/#howto',
        name: 'How to Trade on the Sports Stock Market',
        description:
          'Learn how to trade on the sports stock market in 3 simple steps',
        step: [
          {
            '@type': 'HowToStep',
            position: 1,
            name: 'Buy Team Shares',
            text: 'Purchase shares of NFL, NHL, and NBA teams you believe will perform well.',
          },
          {
            '@type': 'HowToStep',
            position: 2,
            name: 'Trade Anytime',
            text: 'Buy and sell shares throughout the season. Profit from price movements.',
          },
          {
            '@type': 'HowToStep',
            position: 3,
            name: 'Win Championships',
            text: 'If your team wins their championship, each share pays out $100.',
          },
        ],
      },
      {
        '@type': 'WebApplication',
        '@id': 'https://sportystocks.com/#webapp',
        name: 'Sporty Stocks - Sports Stock Market',
        alternateName: 'The Sports Stock Market',
        url: 'https://sportystocks.com',
        description:
          'The sports stock market where you trade NFL, NHL, and NBA team shares like real stocks. Prices based on real championship odds. Free to play with $10,000 virtual money.',
        applicationCategory: 'GameApplication',
        operatingSystem: 'Web',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        featureList: [
          'Trade on the sports stock market with 94 NFL, NHL, and NBA teams',
          'Real-time stock prices based on championship odds',
          '$100 payout per share when your team wins the championship',
          'Free $10,000 play money - no credit card required',
          'Learn stock trading through sports',
          'Compete on weekly, monthly, and all-time leaderboards',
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
              text: 'Purchase shares of NFL, NHL, and NBA teams you believe will perform well. Simply browse the market, select a team, choose how many shares you want to buy, and confirm your order. Prices are based on real championship odds from sportsbooks.',
            },
          },
          {
            '@type': 'Question',
            name: 'Can I trade shares anytime?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Yes! Buy and sell shares throughout the season at current market prices. There are no lock-in periods or restrictions. Trade as frequently as you want and profit from price movements as team performance changes.',
            },
          },
          {
            '@type': 'Question',
            name: 'What happens if my team wins the championship?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'If your team wins their league championship (Super Bowl, Stanley Cup, or NBA Finals), each share pays out $100. Pick the champion early and maximize your returns.',
            },
          },
          {
            '@type': 'Question',
            name: 'Is this real money or just a game?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'You start with $10,000 in virtual play money to learn the platform risk-free. This is a fantasy game with no real money involved - perfect for sports fans and students learning about trading.',
            },
          },
          {
            '@type': 'Question',
            name: 'How are team prices determined?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Team prices are calculated from real championship odds published by major sportsbooks. When a team wins games or their championship odds improve, their stock price increases. When they lose or odds worsen, prices decrease.',
            },
          },
          {
            '@type': 'Question',
            name: 'Do I need a credit card to sign up?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'No! Sign up is completely free and requires no credit card. You will get $10,000 in virtual play money immediately upon registration. Start trading and competing on the leaderboard right away with zero financial commitment.',
            },
          },
          {
            '@type': 'Question',
            name: 'Is Sporty Stocks safe for teenagers?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Yes! Since it uses only play money with no financial risk, Sporty Stocks is completely safe for teenagers and is an excellent educational tool for learning how stock markets work.',
            },
          },
          {
            '@type': 'Question',
            name: 'What are sports stocks?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Sports stocks are shares of professional sports teams that you can buy and sell on our sports stock market. Each team (NFL, NHL, NBA) has a stock price based on their championship odds. You trade these sports stocks just like real stocks - buy low, sell high.',
            },
          },
          {
            '@type': 'Question',
            name: 'How do I become a sporty trader?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'To become a sporty trader, simply sign up for free and receive $10,000 in play money. Then start making sporty trades by buying and selling sports stocks for NFL, NHL, and NBA teams. Track your performance on the leaderboard and compete with other sporty traders.',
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
        aria-label="Live NFL, NHL, and NBA team prices"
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
            {/* Game Badge - Prominent at top */}
            <div className="flex items-center gap-2 rounded-full border-2 border-green-500/50 bg-green-500/10 px-4 py-2 text-sm font-semibold text-green-400">
              <Gamepad2 className="h-4 w-4" />
              <span>FREE GAME - 100% Play Money - No Real Money</span>
            </div>

            {/* Logo */}
            <Image
              src="/assets/white-logo.svg"
              alt="Sporty Stocks Logo"
              width={300}
              height={75}
              priority
              className="h-16 w-auto sm:h-20"
            />

            {/* Primary H1 - Optimized for "sports stock market" */}
            <h1
              id="hero-heading"
              className="text-balance text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl"
            >
              The Sports Stock Market Game
            </h1>

            {/* Subheadline */}
            <p className="text-pretty text-xl text-muted-foreground sm:text-2xl max-w-3xl font-medium">
              A free fantasy game where you trade NFL, NHL, and NBA team shares
            </p>

            {/* Value Proposition */}
            <p className="text-pretty text-lg text-muted-foreground max-w-2xl">
              Practice trading with $10,000 in virtual play money. No real money
              involved. Win $100 per share when your team wins the championship.
              Safe for all ages.
            </p>

            {/* Play Money Badge */}
            <div className="flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-sm font-medium">
              <Gift className="h-4 w-4" />
              <span>Get $10,000 Play Money Instantly</span>
            </div>

            <nav
              className="flex flex-col gap-4 sm:flex-row"
              aria-label="Primary actions"
            >
              <Button asChild size="lg" className="text-lg px-8">
                <Link href="/sign-up">Play Free Now</Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/sign-in">Sign In</Link>
              </Button>
            </nav>
          </section>

          {/* Interactive Chart */}
          {canadiens && (
            <section className="w-full max-w-3xl">
              <LandingInteractiveChart
                teamId={canadiens.id}
                teamName={canadiens.city}
                teamTicker={canadiens.abbreviation}
                teamColor={canadiens.color}
                currentPrice={canadiens.currentPrice}
              />
            </section>
          )}

          {/* Recent Trades + Top Traders - Side by Side */}
          <section className="w-full grid gap-6 lg:grid-cols-2 min-w-0">
            <LandingRecentTrades />
            <LandingTopTraders />
          </section>

          {/* How the Sports Stock Market Works */}
          <section
            className="w-full max-w-3xl"
            aria-labelledby="how-it-works-heading"
          >
            <h2 id="how-it-works-heading" className="text-3xl font-bold mb-4">
              How the Sports Stock Market Works
            </h2>
            <p className="text-muted-foreground mb-8 max-w-2xl mx-auto">
              Our sports stock market lets you trade team shares just like
              stocks on Wall Street. Prices move based on real championship
              odds.
            </p>
            <div className="grid gap-6 sm:grid-cols-3 text-left">
              <article className="flex flex-col gap-2 p-6 rounded-lg border bg-card">
                <h3 className="text-xl font-semibold">1. Buy Team Shares</h3>
                <p className="text-sm text-muted-foreground">
                  Purchase shares of 94 NFL, NHL, and NBA teams on the sports
                  stock market. Prices reflect real championship odds from
                  sportsbooks.
                </p>
              </article>
              <article className="flex flex-col gap-2 p-6 rounded-lg border bg-card">
                <h3 className="text-xl font-semibold">2. Trade Like Stocks</h3>
                <p className="text-sm text-muted-foreground">
                  Buy low, sell high. Team stock prices change as they win or
                  lose games. Trade anytime during the season.
                </p>
              </article>
              <article className="flex flex-col gap-2 p-6 rounded-lg border bg-card">
                <h3 className="text-xl font-semibold">3. Win $100 Per Share</h3>
                <p className="text-sm text-muted-foreground">
                  When your team wins the Super Bowl, Stanley Cup, or NBA
                  Finals, each share pays out $100. Pick champions early.
                </p>
              </article>
            </div>
          </section>

          {/* This is a Game - Prominent Callout */}
          <section className="w-full max-w-3xl">
            <div className="rounded-xl border-2 border-green-500/30 bg-green-500/5 p-6 md:p-8">
              <div className="flex flex-col md:flex-row items-center gap-4 md:gap-6">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-green-500/20">
                  <ShieldCheck className="h-8 w-8 text-green-400" />
                </div>
                <div className="text-center md:text-left">
                  <h2 className="text-xl font-bold text-green-400 mb-2">
                    This is a Game - 100% Play Money
                  </h2>
                  <p className="text-muted-foreground">
                    Sporty Stocks uses <strong>only virtual play money</strong>.
                    There are no real money transactions, no deposits, no
                    withdrawals, and no credit card required. It&apos;s a free
                    fantasy game that&apos;s safe for all ages, including
                    teenagers learning about trading.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Browse by League */}
          <section
            className="w-full max-w-3xl"
            aria-labelledby="browse-leagues-heading"
          >
            <h2 id="browse-leagues-heading" className="text-3xl font-bold mb-6">
              Browse Sports Stocks by League
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Link
                href="/teams/nfl"
                className="flex flex-col items-center gap-2 p-6 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
              >
                <span className="text-2xl font-bold">NFL</span>
                <span className="text-sm text-muted-foreground">
                  32 Teams &bull; Super Bowl
                </span>
              </Link>
              <Link
                href="/teams/nhl"
                className="flex flex-col items-center gap-2 p-6 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
              >
                <span className="text-2xl font-bold">NHL</span>
                <span className="text-sm text-muted-foreground">
                  32 Teams &bull; Stanley Cup
                </span>
              </Link>
              <Link
                href="/teams/nba"
                className="flex flex-col items-center gap-2 p-6 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
              >
                <span className="text-2xl font-bold">NBA</span>
                <span className="text-sm text-muted-foreground">
                  30 Teams &bull; NBA Finals
                </span>
              </Link>
            </div>
          </section>

          {/* Why Sports Stocks Section */}
          <section className="w-full max-w-4xl" aria-labelledby="why-heading">
            <h2 id="why-heading" className="text-3xl font-bold mb-8">
              Why Trade Sports Stocks?
            </h2>
            <div className="grid gap-6 md:grid-cols-2 text-left">
              <div className="p-6 rounded-lg border bg-card">
                <h3 className="text-lg font-semibold mb-2">
                  Real Sports Stocks Prices
                </h3>
                <p className="text-sm text-muted-foreground">
                  Unlike fantasy sports, our sports stocks use real prices based
                  on actual sportsbook odds. When a team wins, their sport stock
                  goes up. When they lose, it goes down.
                </p>
              </div>
              <div className="p-6 rounded-lg border bg-card">
                <h3 className="text-lg font-semibold mb-2">
                  Become a Sporty Trader
                </h3>
                <p className="text-sm text-muted-foreground">
                  Perfect for beginners learning to trade. Be a sporty trader
                  for NFL, NHL, and NBA teams. Learn buy low/sell high through
                  sports teams stocks you love.
                </p>
              </div>
              <div className="p-6 rounded-lg border bg-card">
                <h3 className="text-lg font-semibold mb-2">
                  Zero Risk Sporty Trades
                </h3>
                <p className="text-sm text-muted-foreground">
                  Make sporty trades with $10,000 in play money. No credit card
                  required. Trade sports stocks with no real money at risk. Safe
                  for all ages.
                </p>
              </div>
              <div className="p-6 rounded-lg border bg-card">
                <h3 className="text-lg font-semibold mb-2">
                  Compete as Sports Traders
                </h3>
                <p className="text-sm text-muted-foreground">
                  Climb the leaderboards and compete with other sporty traders.
                  Trade sports teams stocks and prove you are the best at
                  picking winners.
                </p>
              </div>
            </div>
          </section>

          {/* Feature Comparison */}
          <LandingFeatureComparison />

          {/* FAQ Section */}
          <LandingFAQ />

          {/* Final CTA Section */}
          <section className="w-full max-w-2xl space-y-6 rounded-lg border bg-card p-8 md:p-12">
            <div className="inline-flex items-center gap-2 rounded-full bg-green-500/10 px-3 py-1 text-xs font-medium text-green-400 mb-2">
              <Gamepad2 className="h-3 w-3" />
              Free Game
            </div>
            <h2 className="text-3xl font-bold">Start Playing Today</h2>
            <p className="text-lg text-muted-foreground">
              Get $10,000 in virtual play money instantly. No credit card, no
              real money, no risk. Join thousands of players trading team shares
              in this free fantasy sports game.
            </p>
            <Button
              asChild
              size="lg"
              className="w-full sm:w-auto text-lg px-12"
            >
              <Link href="/sign-up">Play Free Now</Link>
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

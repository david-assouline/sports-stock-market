import Link from 'next/link'
import type { Metadata } from 'next'
import { ShieldCheck } from 'lucide-react'

import { Coins } from '@/components/coin'
import { LandingFAQ, faqData } from '@/components/landing-faq'
import { LandingFeatureComparison } from '@/components/landing-feature-comparison'
import { LandingFooter } from '@/components/landing-footer'
import { LandingInteractiveChart } from '@/components/landing-interactive-chart'
import { LandingRecentTrades } from '@/components/landing-recent-trades'
import { LandingTopTraders } from '@/components/landing-top-traders'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { SiteHeader } from '@/components/marketing/site-header'
import { TickerBarWrapper } from '@/components/ticker-bar-wrapper'
import { getTeamsWithPricing } from '@/lib/services/market-data'

export const metadata: Metadata = {
  title: 'Sports Stock Market Game - Free App | NFL, NBA, NHL & MLB Teams',
  description:
    'Your teams, your colors. Sporty Stocks is the free sports stock market game: buy shares of NFL, NBA, NHL and MLB teams with 1,000 SC of play money (Sporty Coins, no cash value). Collect 100 SC per share when your team wins it all.',
  alternates: {
    canonical: 'https://sportystocks.com',
  },
  openGraph: {
    title: 'Sporty Stocks - Your teams, your colors.',
    description:
      'The free sports stock market game. Own shares of every NFL, NBA, NHL and MLB team with Sporty Coins, play money with no cash value. Safe for all ages.',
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
    title: 'Sporty Stocks - Your teams, your colors.',
    description:
      'The free sports stock market game for NFL, NBA, NHL & MLB fans. Play money only (Sporty Coins). Collect 100 SC per share when your team wins it all.',
    images: ['/assets/meta-img.png'],
  },
}

const eyebrow = 'font-mono text-xs uppercase tracking-[0.12em] text-text-3'
const sectionHeading =
  'text-3xl font-extrabold leading-none tracking-[-0.045em] sm:text-4xl'

const LEAGUES = [
  { href: '/teams/nfl', code: 'NFL', teams: 32, title: 'Super Bowl' },
  { href: '/teams/nba', code: 'NBA', teams: 30, title: 'NBA Finals' },
  { href: '/teams/nhl', code: 'NHL', teams: 32, title: 'Stanley Cup' },
  { href: '/teams/mlb', code: 'MLB', teams: 30, title: 'World Series' },
]

export default async function HomePage() {
  // Homepage example team: Montréal Canadiens (owner's pick) for the interactive chart
  const teams = await getTeamsWithPricing()
  const featured = teams.find((team) => team.abbreviation === 'MTL')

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
          'https://www.instagram.com/sporty.stocks/',
          'https://discord.gg/qbkTBECT',
        ],
      },
      {
        '@type': 'VideoGame',
        '@id': 'https://sportystocks.com/#game',
        name: 'Sporty Stocks - The Sports Stock Market',
        alternateName: 'Sports Stock Market',
        description:
          'The sports stock market game where you buy and sell shares of NFL, NBA, NHL and MLB teams with Sporty Coins, play money with no cash value. Prices follow real championship odds.',
        genre: [
          'Sports',
          'Simulation',
          'Strategy',
          'Educational',
          'Stock Market',
        ],
        gamePlatform: ['iOS', 'Android'],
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
            text: 'Get the app and use your 1,000 SC of play money to buy shares of the NFL, NBA, NHL and MLB teams you believe in.',
          },
          {
            '@type': 'HowToStep',
            position: 2,
            name: 'Trade Anytime',
            text: 'Buy and sell shares throughout the season as prices move with real championship odds.',
          },
          {
            '@type': 'HowToStep',
            position: 3,
            name: 'Win Championships',
            text: 'If your team wins its championship, each share pays 100 SC.',
          },
        ],
      },
      {
        '@type': 'MobileApplication',
        '@id': 'https://sportystocks.com/#webapp',
        name: 'Sporty Stocks - Sports Stock Market',
        alternateName: 'The Sports Stock Market',
        url: 'https://sportystocks.com',
        description:
          'The sports stock market game where you trade NFL, NBA, NHL and MLB team shares. Prices follow real championship odds. Free to play: start with 1,000 SC (Sporty Coins), play money with no cash value.',
        applicationCategory: 'GameApplication',
        operatingSystem: 'iOS, Android',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        featureList: [
          'Trade shares of every NFL, NBA, NHL and MLB team',
          'Prices based on real championship odds',
          '100 SC per share when your team wins the championship',
          'Start with 1,000 SC of play money, no credit card required',
          'Learn how markets work through sports',
          'Compete on weekly, monthly, and all-time leaderboards',
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': 'https://sportystocks.com/#faq',
        mainEntity: faqData.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer,
          },
        })),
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

      <SiteHeader />

      {/* Live Market Ticker */}
      <aside
        className="w-full overflow-hidden"
        aria-label="Live NFL, NBA, NHL and MLB team prices"
      >
        <TickerBarWrapper />
      </aside>

      <div className="w-full overflow-x-hidden bg-background">
        <main className="mx-auto flex w-full min-w-0 max-w-6xl flex-col items-center gap-24 px-6 py-16 text-center">
          {/* Hero Section */}
          <section
            className="flex flex-col items-center gap-6"
            aria-labelledby="hero-heading"
          >
            <p className={eyebrow}>The sports stock market game</p>

            <h1
              id="hero-heading"
              className="text-balance text-5xl font-extrabold leading-none tracking-[-0.045em] sm:text-7xl"
            >
              Your teams, your colors.
            </h1>

            {/* SEO subhead */}
            <p className="max-w-2xl text-pretty text-lg font-medium text-text-2 sm:text-xl">
              Sporty Stocks is the free sports stock market game. Buy shares of
              every NFL, NBA, NHL and MLB team and watch them move with real
              championship odds.
            </p>

            <GetAppButtons className="justify-center" />

            <p className="max-w-xl text-sm text-text-3">
              Start with{' '}
              <Coins value={1000} className="font-semibold text-foreground" />{' '}
              of play money. Collect{' '}
              <Coins value={100} className="font-semibold text-foreground" /> a
              share when your team wins it all. Sporty Coins have no cash value.
            </p>
          </section>

          {/* Interactive Chart */}
          {featured && (
            <section className="w-full max-w-3xl" aria-label="Team price chart">
              <LandingInteractiveChart
                teamId={featured.id}
                teamName={featured.fullName}
                teamTicker={featured.abbreviation}
                teamColor={featured.color}
                currentPrice={featured.currentPrice}
              />
            </section>
          )}

          {/* Recent Trades + Top Traders - Side by Side */}
          <section
            className="grid w-full min-w-0 gap-6 lg:grid-cols-2"
            aria-label="Community activity"
          >
            <LandingRecentTrades />
            <LandingTopTraders />
          </section>

          {/* How the Sports Stock Market Works */}
          <section
            className="w-full max-w-4xl"
            aria-labelledby="how-it-works-heading"
          >
            <p className={`${eyebrow} mb-3`}>How it works</p>
            <h2 id="how-it-works-heading" className={`${sectionHeading} mb-4`}>
              How the sports stock market works
            </h2>
            <p className="mx-auto mb-10 max-w-2xl text-lg text-text-2">
              Trade team shares like stocks. Prices move with real championship
              odds.
            </p>
            <div className="grid gap-4 text-left sm:grid-cols-3">
              <article className="flex flex-col gap-2 rounded-xl bg-surface p-6">
                <span className="font-mono text-xs text-text-3">01</span>
                <h3 className="text-xl font-bold tracking-[-0.02em]">
                  Buy team shares
                </h3>
                <p className="text-sm text-text-2">
                  Pick from every NFL, NBA, NHL and MLB team. Prices reflect
                  each team&apos;s real championship odds.
                </p>
              </article>
              <article className="flex flex-col gap-2 rounded-xl bg-surface p-6">
                <span className="font-mono text-xs text-text-3">02</span>
                <h3 className="text-xl font-bold tracking-[-0.02em]">
                  Trade like stocks
                </h3>
                <p className="text-sm text-text-2">
                  Buy low, sell high. Prices move as teams win and lose. Trade
                  anytime during the season.
                </p>
              </article>
              <article className="flex flex-col gap-2 rounded-xl bg-surface p-6">
                <span className="font-mono text-xs text-text-3">03</span>
                <h3 className="text-xl font-bold tracking-[-0.02em]">
                  Collect 100 SC a share
                </h3>
                <p className="text-sm text-text-2">
                  When your team wins the Super Bowl, NBA Finals, Stanley Cup or
                  World Series, every share pays{' '}
                  <Coins
                    value={100}
                    className="font-semibold text-foreground"
                  />
                  .
                </p>
              </article>
            </div>
          </section>

          {/* Play money callout */}
          <section
            className="w-full max-w-3xl"
            aria-labelledby="play-money-heading"
          >
            <div className="flex flex-col items-center gap-4 rounded-xl bg-surface p-6 text-center md:flex-row md:gap-6 md:p-8 md:text-left">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-background">
                <ShieldCheck
                  className="size-7 text-foreground"
                  aria-hidden="true"
                />
              </div>
              <div>
                <h2
                  id="play-money-heading"
                  className="mb-2 text-xl font-bold tracking-[-0.02em]"
                >
                  It&apos;s a game. 100% play money.
                </h2>
                <p className="text-text-2">
                  Everything runs on <strong>Sporty Coins</strong>, play money
                  with no cash value. No deposits, no withdrawals, no credit
                  card. Free and safe for all ages, including teens learning how
                  markets work.
                </p>
              </div>
            </div>
          </section>

          {/* Browse by League */}
          <section
            className="w-full max-w-4xl"
            aria-labelledby="browse-leagues-heading"
          >
            <p className={`${eyebrow} mb-3`}>Leagues</p>
            <h2
              id="browse-leagues-heading"
              className={`${sectionHeading} mb-8`}
            >
              Browse sports stocks by league
            </h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {LEAGUES.map((league) => (
                <Link
                  key={league.code}
                  href={league.href}
                  className="flex min-h-11 flex-col items-center gap-2 rounded-xl bg-surface p-6 transition-colors hover:bg-border"
                >
                  <span className="font-mono text-xl font-semibold">
                    {league.code}
                  </span>
                  <span className="text-sm text-text-3">
                    {league.teams} teams · {league.title}
                  </span>
                </Link>
              ))}
            </div>
          </section>

          {/* Why Sports Stocks Section */}
          <section className="w-full max-w-4xl" aria-labelledby="why-heading">
            <p className={`${eyebrow} mb-3`}>Why play</p>
            <h2 id="why-heading" className={`${sectionHeading} mb-8`}>
              Why trade sports stocks?
            </h2>
            <div className="grid gap-4 text-left md:grid-cols-2">
              <div className="rounded-xl bg-surface p-6">
                <h3 className="mb-2 text-lg font-bold tracking-[-0.02em]">
                  Real sports stock prices
                </h3>
                <p className="text-sm text-text-2">
                  Unlike fantasy sports, prices follow real championship odds.
                  When a team wins, its stock goes up. When it loses, it goes
                  down.
                </p>
              </div>
              <div className="rounded-xl bg-surface p-6">
                <h3 className="mb-2 text-lg font-bold tracking-[-0.02em]">
                  Become a sporty trader
                </h3>
                <p className="text-sm text-text-2">
                  Made for first-time traders. Learn buy low, sell high with the
                  teams you already love.
                </p>
              </div>
              <div className="rounded-xl bg-surface p-6">
                <h3 className="mb-2 text-lg font-bold tracking-[-0.02em]">
                  Nothing real at risk
                </h3>
                <p className="text-sm text-text-2">
                  Make sporty trades with{' '}
                  <Coins
                    value={1000}
                    className="font-semibold text-foreground"
                  />{' '}
                  of play money. No credit card, no real money. Safe for all
                  ages.
                </p>
              </div>
              <div className="rounded-xl bg-surface p-6">
                <h3 className="mb-2 text-lg font-bold tracking-[-0.02em]">
                  Compete with other fans
                </h3>
                <p className="text-sm text-text-2">
                  Climb the leaderboards and prove you&apos;re the best at
                  picking winners.
                </p>
              </div>
            </div>
          </section>

          {/* Feature Comparison */}
          <LandingFeatureComparison />

          {/* FAQ Section */}
          <LandingFAQ />
        </main>

        {/* Final CTA Section */}
        <section
          className="dark bg-background text-foreground"
          aria-labelledby="cta-heading"
        >
          <div className="mx-auto flex max-w-3xl flex-col items-center gap-6 px-6 py-24 text-center">
            <p className={eyebrow}>Free on iOS and Android</p>
            <h2
              id="cta-heading"
              className="text-5xl font-extrabold leading-none tracking-[-0.045em] sm:text-6xl"
            >
              Own your team.
            </h2>
            <p className="max-w-xl text-lg text-text-2">
              Get the app and start with{' '}
              <Coins
                value={1000}
                coinClassName="text-white"
                className="font-semibold text-foreground"
              />{' '}
              of play money. No credit card, no real money.
            </p>
            <GetAppButtons inverted className="justify-center" />
          </div>
        </section>
      </div>

      {/* Footer */}
      <LandingFooter />
    </>
  )
}

import Link from 'next/link'
import type { Metadata } from 'next'

import { Coins } from '@/components/coin'
import { LandingFAQ, faqData } from '@/components/landing-faq'
import { LandingFooter } from '@/components/landing-footer'
import { LandingInteractiveChart } from '@/components/landing-interactive-chart'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { SiteHeader } from '@/components/marketing/site-header'
import { TickerBarWrapper } from '@/components/ticker-bar-wrapper'
import { getTeamsWithPricing } from '@/lib/services/market-data'

export const metadata: Metadata = {
  title: 'Sports Stock Market Game - Free App for Every Major Sport',
  description:
    'Your teams, your colors. Sporty Stocks is the free sports stock market game: buy shares of teams across all major sports with 1,000 SC of play money (Sporty Coins, no cash value). Collect 100 SC per share when your team wins it all.',
  alternates: {
    canonical: 'https://sportystocks.com',
  },
  openGraph: {
    title: 'Sporty Stocks - Your teams, your colors.',
    description:
      'The free sports stock market game. Own shares of teams across all major sports with Sporty Coins, play money with no cash value. Safe for all ages.',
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
      'The free sports stock market game for fans of every major sport. Play money only (Sporty Coins). Collect 100 SC per share when your team wins it all.',
    images: ['/assets/meta-img.png'],
  },
}

const sectionHeading =
  'text-3xl font-extrabold leading-none tracking-[-0.045em] sm:text-4xl'

const SPORTS = [
  { href: '/teams/nfl', label: 'Football', teams: 32 },
  { href: '/teams/nba', label: 'Basketball', teams: 30 },
  { href: '/teams/nhl', label: 'Hockey', teams: 32 },
  { href: '/teams/mlb', label: 'Baseball', teams: 30 },
]

const STEPS = [
  {
    title: 'Buy team shares',
    text: 'Pick any team across all major sports. Its price follows its real championship odds.',
  },
  {
    title: 'Trade all season',
    text: 'Prices move as teams win and lose. Buy low, sell high, any time.',
  },
  {
    title: 'Collect when they win it all',
    text: 'Every share of the champion pays 100 SC.',
  },
]

export default async function HomePage() {
  // Homepage example team: Montréal Canadiens (owner's pick)
  const teams = await getTeamsWithPricing()
  const featured = teams.find((team) => team.abbreviation === 'MTL')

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
          'The sports stock market game where you buy and sell shares of teams across all major sports with Sporty Coins, play money with no cash value. Prices follow real championship odds.',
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
        description: 'How to trade team shares on the sports stock market',
        step: [
          {
            '@type': 'HowToStep',
            position: 1,
            name: 'Buy Team Shares',
            text: 'Get the app and use your 1,000 SC of play money to buy shares of the teams you believe in.',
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
          'The sports stock market game where you trade team shares across all major sports. Prices follow real championship odds. Free to play: start with 1,000 SC (Sporty Coins), play money with no cash value.',
        applicationCategory: 'GameApplication',
        operatingSystem: 'iOS, Android',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        featureList: [
          'Trade shares of teams across all major sports',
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
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <SiteHeader />

      <aside
        className="w-full overflow-hidden"
        aria-label="Team prices across all major sports"
      >
        <TickerBarWrapper />
      </aside>

      <div className="w-full overflow-x-hidden bg-background">
        <main className="mx-auto flex w-full min-w-0 max-w-5xl flex-col gap-32 px-6 pt-20 pb-24">
          {/* Hero */}
          <section
            className="flex flex-col items-center gap-6 text-center"
            aria-labelledby="hero-heading"
          >
            <h1
              id="hero-heading"
              className="text-balance text-5xl font-extrabold leading-none tracking-[-0.045em] sm:text-7xl"
            >
              Your teams, your colors.
            </h1>
            <p className="max-w-xl text-pretty text-lg text-text-2 sm:text-xl">
              Buy shares of teams across all major sports and watch them move
              with real championship odds. Free, with play money.
            </p>
            <GetAppButtons className="justify-center" />
            <p className="text-sm text-text-3">
              Start with{' '}
              <Coins value={1000} className="font-semibold text-foreground" />.
              Sporty Coins have no cash value.
            </p>
          </section>

          {/* Real price data for one team */}
          {featured && (
            <section
              className="mx-auto w-full max-w-3xl"
              aria-label={`${featured.fullName} share price`}
            >
              <LandingInteractiveChart
                teamId={featured.id}
                teamName={featured.fullName}
                teamTicker={featured.abbreviation}
                teamColor={featured.color}
                currentPrice={featured.currentPrice}
              />
            </section>
          )}

          {/* How it works */}
          <section aria-labelledby="how-it-works-heading">
            <h2 id="how-it-works-heading" className={`${sectionHeading} mb-10`}>
              How it works
            </h2>
            <ol className="grid gap-10 sm:grid-cols-3 sm:gap-8">
              {STEPS.map((step, index) => (
                <li key={step.title} className="flex flex-col gap-2">
                  <span className="font-mono text-sm text-text-3">
                    {index + 1}
                  </span>
                  <h3 className="text-xl font-bold tracking-[-0.02em]">
                    {step.title}
                  </h3>
                  <p className="text-text-2">{step.text}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* Play money */}
          <section className="max-w-2xl" aria-labelledby="play-money-heading">
            <h2 id="play-money-heading" className={`${sectionHeading} mb-4`}>
              A game, not a sportsbook.
            </h2>
            <p className="text-lg text-text-2">
              Everything runs on Sporty Coins, play money with no cash value. No
              deposits, no withdrawals, no credit card. You can&apos;t win or
              lose real money, so it&apos;s safe for all ages and a good way to
              learn how markets work.
            </p>
          </section>

          {/* Browse by sport */}
          <section aria-labelledby="browse-sports-heading">
            <h2 id="browse-sports-heading" className={`${sectionHeading} mb-8`}>
              Browse teams
            </h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {SPORTS.map((sport) => (
                <li key={sport.href}>
                  <Link
                    href={sport.href}
                    className="flex min-h-11 flex-col gap-1 rounded-xl bg-surface p-5 transition-colors hover:bg-border"
                  >
                    <span className="text-lg font-bold tracking-[-0.02em]">
                      {sport.label}
                    </span>
                    <span className="text-sm text-text-3">
                      {sport.teams} teams
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <LandingFAQ />
        </main>
      </div>

      <LandingFooter />
    </>
  )
}

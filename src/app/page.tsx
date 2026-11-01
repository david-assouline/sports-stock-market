import Link from 'next/link'
import Image from 'next/image'
import { formatPercent } from '@sporty/brand'
import type { Metadata } from 'next'

import { Coins } from '@/components/coin'
import { LandingFAQ, faqData } from '@/components/landing-faq'
import { LandingFooter } from '@/components/landing-footer'
import { TeamDemo } from '@/components/marketing/team-demo'
import { TeamAvatar } from '@/components/team-avatar'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { SiteHeader } from '@/components/marketing/site-header'
import {
  getWebsiteMarket,
  getPublicLeaderboard,
} from '@/lib/services/website-data'
import { APP_STORE_URL, PLAY_STORE_URL } from '@/lib/config/app-links'
import { dailyChangePct, topMovers } from '@/lib/market-movers'
import { sportSlug } from './teams/sports'

// Prices move a few times a day; refresh the cached page at most every 15 min.
export const revalidate = 900

const STORE_URLS = [PLAY_STORE_URL, APP_STORE_URL]

export const metadata: Metadata = {
  title: { absolute: 'Sporty Stocks | Free Sports Stock Market Game' },
  description:
    'Your teams. Your portfolio. Sporty Stocks is the free sports stock market game: buy shares of teams across all major sports with 1,000 SC (Sporty Coins). Collect 100 SC per share when your team wins it all.',
  alternates: {
    canonical: 'https://sportystocks.com',
  },
  openGraph: {
    title: 'Sporty Stocks - Your teams. Your portfolio.',
    description:
      'The free sports stock market game. Own shares of teams across all major sports with Sporty Coins.',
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
    title: 'Sporty Stocks - Your teams. Your portfolio.',
    description:
      'The free sports stock market game for fans of every major sport. Collect 100 SC per share when your team wins it all.',
    images: ['/assets/meta-img.png'],
  },
}

const sectionHeading =
  'text-3xl font-extrabold leading-none tracking-[-0.045em] sm:text-4xl'

const SPORTS = [
  { href: '/teams/football', label: 'Football', teams: 32 },
  { href: '/teams/basketball', label: 'Basketball', teams: 30 },
  { href: '/teams/hockey', label: 'Hockey', teams: 32 },
  { href: '/teams/baseball', label: 'Baseball', teams: 30 },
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
  const [teams, leaderboard] = await Promise.all([
    getWebsiteMarket(),
    getPublicLeaderboard(),
  ])
  const demoTeams = teams.filter(
    (team) => team.price > 0 && team.price <= 1000 && !team.is_locked
  )
  const moving = topMovers(teams)

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': 'https://sportystocks.com/#website',
        name: 'Sporty Stocks',
        alternateName: 'Sports Stock Market',
        url: 'https://sportystocks.com',
        inLanguage: 'en',
        publisher: { '@id': 'https://sportystocks.com/#organization' },
      },
      {
        '@type': 'Organization',
        '@id': 'https://sportystocks.com/#organization',
        name: 'Sporty Stocks',
        url: 'https://sportystocks.com',
        email: 'support@sportystocks.com',
        logo: {
          '@type': 'ImageObject',
          url: 'https://sportystocks.com/assets/green-logo.png',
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
          'The sports stock market game where you buy and sell shares of teams across all major sports with Sporty Coins. Prices follow real championship odds.',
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
            text: 'Get the app and use your 1,000 SC to buy shares of the teams you believe in.',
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
          'The sports stock market game where you trade team shares across all major sports. Prices follow real championship odds. Free to play: start with 1,000 SC (Sporty Coins).',
        applicationCategory: 'GameApplication',
        operatingSystem: 'iOS, Android',
        installUrl: STORE_URLS,
        downloadUrl: STORE_URLS,
        sameAs: STORE_URLS,
        publisher: { '@id': 'https://sportystocks.com/#organization' },
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        featureList: [
          'Trade shares of teams across all major sports',
          'Prices based on real championship odds',
          '100 SC per share when your team wins the championship',
          'Start with 1,000 SC, no credit card required',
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
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-6 pb-24">
        <section
          className="grid items-center gap-12 py-16 lg:grid-cols-[1.2fr_1fr] lg:gap-20 lg:py-24"
          aria-labelledby="hero-heading"
        >
          <div>
            <p className="mb-6 text-sm text-text-2">
              The sports stock market game
            </p>
            <h1
              id="hero-heading"
              className="max-w-xl text-5xl font-extrabold leading-[1.02] tracking-[-0.055em] sm:text-7xl"
            >
              Your teams.
              <br />
              Your portfolio.
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-text-2">
              You already have an opinion on who wins. Build a portfolio around
              it. Trade team shares across all major sports.
            </p>
            <GetAppButtons className="mt-6" />
            <p className="mt-3 text-sm text-text-3">
              Start with <Coins value={1000} />. Free to play. No cash value.
            </p>
            <Link
              href="/draft"
              className="mt-4 inline-block text-sm font-semibold text-foreground underline underline-offset-4 hover:opacity-80"
            >
              Or play today’s Daily Draft in your browser
            </Link>
          </div>
          <figure className="mx-auto w-full max-w-[300px] sm:max-w-[320px]">
            <div className="overflow-hidden rounded-[2.8rem] border-[8px] border-[#292c34] bg-surface ring-1 ring-white/15">
              <Image
                src="/assets/app/your-teams.png"
                alt="Sporty Stocks Your teams screen: Yankees, Cowboys, Lakers, Maple Leafs and Chiefs with share values and gains, plus weekly challenges"
                width={1206}
                height={2622}
                sizes="(max-width: 640px) 284px, 304px"
                preload
                className="h-auto w-full"
              />
            </div>
            <figcaption className="mt-4 text-center text-xs text-text-3">
              Your teams in Sporty Stocks · prices move all season
            </figcaption>
          </figure>
        </section>

        <section
          className="border-t border-border py-16"
          aria-labelledby="demo-heading"
        >
          <div className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <h2 id="demo-heading" className={sectionHeading}>
              Try it. Pick a team.
            </h2>
            <p className="max-w-sm text-sm text-text-2">
              Choose your shares. See what a price move would mean for your
              portfolio.
            </p>
          </div>
          <TeamDemo teams={demoTeams} />
        </section>

        <section
          className="border-t border-border py-16"
          aria-labelledby="how-it-works-heading"
        >
          <h2 id="how-it-works-heading" className={`${sectionHeading} mb-10`}>
            A season to make your calls.
          </h2>
          <ol className="grid gap-8 sm:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title}>
                <span className="font-mono text-xs text-text-3">
                  0{index + 1}
                </span>
                <h3 className="mt-4 text-lg font-bold">{step.title}</h3>
                <p className="mt-3 leading-relaxed text-text-2">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section
          className="border-t border-border py-16"
          aria-labelledby="sports-heading"
        >
          <h2 id="sports-heading" className={sectionHeading}>
            Whoever you root for.
          </h2>
          <p className="mt-4 max-w-xl text-text-2">
            Follow the teams you know. Discover the ones you don’t. One
            portfolio across all major sports.
          </p>
          <ul className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {SPORTS.map((sport, i) => (
              <li key={sport.href}>
                <Link
                  href={sport.href}
                  className="flex min-h-16 items-center gap-3 rounded-lg px-3 hover:bg-surface"
                >
                  <span aria-hidden="true" className="text-2xl">
                    {['🏈', '🏀', '🏒', '⚾'][i]}
                  </span>
                  <span className="font-semibold">{sport.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section
          className="border-t border-border py-16"
          aria-labelledby="leaderboard-heading"
        >
          <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <h2 id="leaderboard-heading" className={sectionHeading}>
              A little friendly competition.
            </h2>
            <p className="text-sm text-text-2">
              This week · ranked by portfolio return
            </p>
          </div>
          {leaderboard === null ? (
            <p className="text-text-2">
              The leaderboard is temporarily unavailable. Please try again
              shortly.
            </p>
          ) : leaderboard.length === 0 ? (
            <p className="text-text-2">
              The leaderboard is waiting for its first players.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">
                  Real players’ weekly portfolio returns. Equal returns share a
                  rank.
                </caption>
                <thead className="border-b border-border text-left text-xs text-text-3">
                  <tr>
                    <th scope="col" className="py-4 pr-4">
                      Rank
                    </th>
                    <th scope="col" className="py-4">
                      Player
                    </th>
                    <th scope="col" className="py-4 text-right">
                      Value (SC)
                    </th>
                    <th scope="col" className="py-4 pl-4 text-right">
                      Return
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((player, index) => (
                    <tr
                      key={`${player.username}:${index}`}
                      className="border-b border-border"
                    >
                      <td className="py-5 pr-4 font-mono text-text-3">
                        {player.rank}
                      </td>
                      <th scope="row" className="py-5 text-left font-semibold">
                        {player.username}
                      </th>
                      <td className="py-5 text-right font-mono">
                        <Coins value={player.total_value} decimals={2} />
                      </td>
                      <td
                        className={`py-5 pl-4 text-right font-mono ${player.gain_pct > 0 ? 'text-gain' : player.gain_pct < 0 ? 'text-loss' : 'text-text-2'}`}
                      >
                        {formatPercent(player.gain_pct)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-4 text-xs text-text-3">
                Real game data at page load. Weeks begin Monday, Eastern time.
                Equal returns share a rank.
              </p>
            </div>
          )}
        </section>

        {moving.length > 0 ? (
          <section
            className="border-t border-border py-16"
            aria-labelledby="moving-heading"
          >
            <h2 id="moving-heading" className={`${sectionHeading} mb-8`}>
              Moving today
            </h2>
            <ul className="divide-y divide-border">
              {moving.map((team) => {
                const change = dailyChangePct(team) ?? 0
                return (
                  <li key={team.id}>
                    <Link
                      href={`/teams/${sportSlug(team.sport)}/${team.abbreviation.toLowerCase()}`}
                      className="flex min-h-20 items-center gap-3 py-4 hover:opacity-80"
                    >
                      <TeamAvatar
                        ticker={team.abbreviation}
                        color={team.color}
                        secondary={team.secondary_color}
                        size="sm"
                      />
                      <span className="flex-1 text-sm font-semibold">
                        {team.full_name}
                      </span>
                      <Coins
                        value={team.price}
                        decimals={2}
                        className="text-sm font-mono"
                      />
                      <span
                        className={`w-20 text-right text-xs font-mono ${change < 0 ? 'text-loss' : change > 0 ? 'text-gain' : 'text-text-2'}`}
                      >
                        {formatPercent(change)}
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
            <p className="mt-4 text-xs text-text-3">
              Change from the latest recorded price at least 24 hours ago.
            </p>
          </section>
        ) : null}

        <section className="border-t border-border pt-16">
          <LandingFAQ />
        </section>
      </main>
      <LandingFooter />
    </>
  )
}

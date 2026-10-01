import Link from 'next/link'
import { GraduationCap, Shield, TrendingUp, Users } from 'lucide-react'
import type { Metadata } from 'next'

import { Coins } from '@/components/coin'
import { LandingFooter } from '@/components/landing-footer'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { SiteHeader } from '@/components/marketing/site-header'

export const metadata: Metadata = {
  title: 'About Sporty Stocks - The Sports Stock Market Game',
  description:
    'Sporty Stocks is a free sports game where you buy shares in teams with Sporty Coins (SC), play money with no cash value. Learn about our mission to make markets fun for every fan.',
  alternates: {
    canonical: 'https://sportystocks.com/about',
  },
  openGraph: {
    title: 'About Sporty Stocks | Sports Stock Market Game',
    description:
      'Learn about Sporty Stocks - the free sports game where you trade NFL, NHL, and NBA team shares with Sporty Coins (SC), play money with no cash value.',
    url: 'https://sportystocks.com/about',
    images: [
      {
        url: '/assets/meta-img.png',
        width: 1200,
        height: 630,
        alt: 'About Sporty Stocks',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'About Sporty Stocks | Sports Stock Market Game',
    description:
      'Learn about Sporty Stocks - the free sports game where you trade NFL, NHL, and NBA team shares with Sporty Coins (SC), play money with no cash value.',
    images: ['/assets/meta-img.png'],
  },
}

const MISSION = [
  {
    icon: GraduationCap,
    title: 'Make learning fun',
    body: 'The best way to learn how markets move is to play one. Sporty Stocks teaches real market ideas with zero financial risk.',
  },
  {
    icon: Shield,
    title: 'Keep it safe',
    body: 'No real money, ever. This is a game, not gambling. Safe for every age, including teens meeting markets for the first time.',
  },
  {
    icon: TrendingUp,
    title: 'Real market moves',
    body: 'Prices follow real championship odds from sportsbooks, so every win, loss and injury moves your teams.',
  },
  {
    icon: Users,
    title: 'Better with friends',
    body: 'Climb the leaderboards, follow other fans and share your portfolio. Sports are more fun together.',
  },
]

const WHY_PLAY_MONEY = [
  {
    title: 'Zero financial risk',
    body: 'Make mistakes, learn from them and sharpen your strategy without losing a thing.',
  },
  {
    title: 'Safe for all ages',
    body: 'Students and teens can learn how markets work with no legal or financial worries.',
  },
  {
    title: 'Focus on fun',
    body: 'Real money makes it stressful. Play money keeps it a game you enjoy and learn from.',
  },
  {
    title: 'No gambling',
    body: 'This is not sports betting. Sporty Coins have no cash value and there are no real-money transactions.',
  },
]

const LEAGUES = [
  { code: 'NFL', teams: 32, title: 'Super Bowl' },
  { code: 'NHL', teams: 32, title: 'Stanley Cup' },
  { code: 'NBA', teams: 30, title: 'NBA Finals' },
]

const eyebrow = 'font-mono text-xs uppercase tracking-[0.12em] text-text-3'
const h2 = 'text-2xl font-extrabold tracking-[-0.045em] md:text-3xl'

export default function AboutPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl px-6 py-16 md:py-24">
        <p className={eyebrow}>About</p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-[-0.045em] md:text-6xl">
          The stock market, for sports fans.
        </h1>
        <p className="mt-6 text-lg text-text-2">
          Sporty Stocks is a free sports game with the thrill of a market. Buy
          shares in 94 NFL, NHL and NBA teams with Sporty Coins (SC), play money
          with no cash value. New players start with <Coins value={1000} />.
          When your team wins it all, every share pays <Coins value={100} />.
        </p>

        <section className="mt-16">
          <h2 className={h2}>Our mission</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {MISSION.map(({ icon: Icon, title, body }) => (
              <div key={title} className="rounded-xl bg-surface p-6">
                <Icon className="h-6 w-6 text-foreground" aria-hidden="true" />
                <h3 className="mt-4 font-bold">{title}</h3>
                <p className="mt-2 text-sm text-text-2">{body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-16">
          <h2 className={h2}>Why play money?</h2>
          <p className="mt-4 text-text-2">
            We built Sporty Stocks as a play-money game on purpose.
          </p>
          <ol className="mt-6 space-y-4">
            {WHY_PLAY_MONEY.map(({ title, body }, i) => (
              <li key={title} className="flex items-start gap-4">
                <span className="font-mono text-sm text-text-3 tabular-nums">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <p className="text-text-2">
                  <strong className="font-bold text-foreground">
                    {title}.
                  </strong>{' '}
                  {body}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-16">
          <h2 className={h2}>How prices work</h2>
          <p className="mt-4 text-text-2">
            Team prices come from real championship odds published by major
            sportsbooks. The formula is simple:
          </p>
          <div className="mt-6 rounded-xl bg-surface p-6 text-center">
            <p className="text-lg font-semibold">
              Price = championship probability × <Coins value={100} /> × 0.95
            </p>
          </div>
          <p className="mt-6 text-text-2">
            When a team wins and its title odds improve, its price climbs. When
            it loses or its odds slip, the price drops. Real games, real moves.
          </p>
        </section>

        <section className="mt-16">
          <h2 className={h2}>Leagues</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {LEAGUES.map((league) => (
              <div key={league.code} className="rounded-xl bg-surface p-6">
                <h3 className="font-mono text-sm font-semibold tracking-[0.12em]">
                  {league.code}
                </h3>
                <p className="mt-3 text-2xl font-extrabold tracking-[-0.045em]">
                  {league.teams} teams
                </p>
                <p className="mt-1 text-sm text-text-3">{league.title}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <section className="dark bg-background text-foreground">
        <div className="mx-auto w-full max-w-3xl px-6 py-16 md:py-24">
          <h2 className="text-3xl font-extrabold tracking-[-0.045em] md:text-5xl">
            Ready to own your team?
          </h2>
          <p className="mt-4 text-lg text-text-2">
            Get the free app and start with{' '}
            <Coins value={1000} coinClassName="text-white" /> of play money. No
            real money, ever.
          </p>
          <GetAppButtons inverted className="mt-8" />
          <p className="mt-6 text-sm text-text-3">
            New here?{' '}
            <Link
              href="/how-to-play"
              className="text-foreground underline underline-offset-4"
            >
              Learn how to play
            </Link>
          </p>
        </div>
      </section>

      <LandingFooter />
    </>
  )
}

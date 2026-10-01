import Link from 'next/link'
import type { Metadata } from 'next'

import { Coins } from '@/components/coin'
import { LandingFooter } from '@/components/landing-footer'
import { PageCta } from '@/components/marketing/page-cta'
import { SiteHeader } from '@/components/marketing/site-header'

const SHARE_DESCRIPTION =
  'Sporty Stocks is a free sports game where you trade team shares across all major sports with Sporty Coins (SC), play money with no cash value.'

export const metadata: Metadata = {
  title: 'About Sporty Stocks - The Sports Stock Market Game',
  description:
    'Sporty Stocks is a free sports game where you buy shares in teams with Sporty Coins (SC), play money with no cash value. Why we built it and how it works.',
  alternates: {
    canonical: 'https://sportystocks.com/about',
  },
  openGraph: {
    title: 'About Sporty Stocks | Sports Stock Market Game',
    description: SHARE_DESCRIPTION,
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
    description: SHARE_DESCRIPTION,
    images: ['/assets/meta-img.png'],
  },
}

const h2 = 'mt-14 text-2xl font-extrabold tracking-[-0.045em] md:text-3xl'
const p = 'mt-4 text-lg leading-relaxed text-text-2'

export default function AboutPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl px-6 py-16 md:py-24">
        <h1 className="text-4xl font-extrabold tracking-[-0.045em] md:text-6xl">
          The stock market, for sports fans.
        </h1>
        <p className="mt-6 text-xl leading-relaxed text-text-2">
          Sporty Stocks lets you buy shares in 124 teams across all major sports
          with Sporty Coins (SC), play money with no cash value. New players
          start with <Coins value={1000} />. When your team wins the
          championship, every share pays <Coins value={100} />.
        </p>

        <h2 className={h2}>Why we built it</h2>
        <p className={p}>
          The best way to understand how markets move is to take part in one.
          Most people never do until real money is involved. We wanted a market
          anyone could join, where every win, loss and injury moves a price you
          care about, and where a bad call costs nothing but pride.
        </p>
        <p className={p}>
          It is also more fun with friends. Leaderboards, public portfolios and
          following other fans turn a season into a running competition.
        </p>

        <h2 className={h2}>Why play money</h2>
        <p className={p}>
          Sporty Stocks is play money on purpose. Sporty Coins have no cash
          value, and there are no deposits, withdrawals or real-money
          transactions. That makes it a game rather than sports betting, and
          safe for every age, including students meeting markets for the first
          time.
        </p>

        <h2 className={h2}>How prices work</h2>
        <p className={p}>
          Team prices come from championship odds published by major
          sportsbooks:
        </p>
        <p className="mt-6 border-l-2 border-border pl-5 text-lg font-semibold">
          Price = championship probability × <Coins value={100} /> × 0.95
        </p>
        <p className={p}>
          When a team&apos;s championship odds improve, its price climbs. When
          it loses or its odds slip, the price drops. The{' '}
          <Link
            href="/how-to-play"
            className="text-foreground underline underline-offset-4"
          >
            how to play guide
          </Link>{' '}
          walks through it step by step.
        </p>

        <PageCta title="Own your team.">
          Get the free app and start with <Coins value={1000} /> of play money.
          No real money, ever.
        </PageCta>
      </main>

      <LandingFooter />
    </>
  )
}

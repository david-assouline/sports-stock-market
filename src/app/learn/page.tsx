import Link from 'next/link'
import type { Metadata } from 'next'

import { Coins } from '@/components/coin'
import { LandingFooter } from '@/components/landing-footer'
import { PageCta } from '@/components/marketing/page-cta'
import { SiteHeader } from '@/components/marketing/site-header'

export const metadata: Metadata = {
  title: 'Learn Stock Trading - Free Educational Game for Students',
  description:
    'Learn how the stock market works through a sports game. Built for high school and college students. No real money, no risk. Practice trading with 1,000 Sporty Coins (SC), play money with no cash value.',
  keywords: [
    'learn stock trading free',
    'stock market for students',
    'stock market simulator for teens',
    'practice trading no risk',
    'educational trading game',
    'high school economics',
    'learn markets teenagers',
    'stock market basics',
    'trading for beginners',
  ],
  alternates: {
    canonical: 'https://sportystocks.com/learn',
  },
  openGraph: {
    title: 'Learn Stock Trading | Free Educational Game for Students',
    description:
      'Practice trading with play money. A sports stock market for students learning how markets work.',
    url: 'https://sportystocks.com/learn',
  },
}

const h2 = 'mt-14 text-2xl font-extrabold tracking-[-0.045em] md:text-3xl'
const p = 'mt-4 text-lg leading-relaxed text-text-2'
const ul = 'mt-4 list-disc space-y-2 pl-5 text-lg leading-relaxed text-text-2'
const strong = 'font-semibold text-foreground'

export default function LearnPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'LearningResource',
    name: 'Learn Stock Trading with Sporty Stocks',
    description:
      'An educational game that teaches stock market concepts through sports team trading with Sporty Coins (SC), play money with no cash value',
    educationalLevel: 'High School, College',
    learningResourceType: 'Simulation',
    teaches: [
      'Stock market basics',
      'Trading strategies',
      'Portfolio management',
      'Risk and diversification',
      'Supply and demand',
    ],
    isAccessibleForFree: true,
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl px-6 py-16 md:py-24">
        <h1 className="text-4xl font-extrabold tracking-[-0.045em] md:text-6xl">
          Learn the market through sports.
        </h1>
        <p className="mt-6 text-xl leading-relaxed text-text-2">
          Most market simulators are dry. Sporty Stocks ties the same ideas to
          something you already follow. You get <Coins value={1000} /> of Sporty
          Coins (SC), play money with no cash value, and trade real teams with
          nothing at stake.
        </p>

        <h2 className={h2}>What is a stock market?</h2>
        <p className={p}>
          A stock market is where people buy and sell shares. Buy a share and
          you own a small piece of something. On a real exchange that is a
          company. Here it is a sports team.
        </p>
        <p className={p}>
          Each team&apos;s price is based on its chance of winning the
          championship. If it wins, every share pays <Coins value={100} />. You
          can sell early to lock in a gain, or hold all the way to the title.
        </p>

        <h2 className={h2}>How prices change</h2>
        <p className={p}>
          Real stocks move with supply and demand, company results and
          sentiment. Team prices move with championship odds, so they rise when
          a team wins games, gets key players back or clinches a playoff spot.
          They fall after losses, injuries and, finally, elimination.
        </p>

        <h2 className={h2}>Three basic strategies</h2>
        <p className={p}>
          <strong className={strong}>Buy low, sell high.</strong> Buy a team
          after a loss knocks its price down, then sell once a winning streak
          lifts it.
        </p>
        <p className={p}>
          <strong className={strong}>Value picks.</strong> Look for teams priced
          below what you think they are worth, and hold until the market comes
          around.
        </p>
        <p className={p}>
          <strong className={strong}>Momentum.</strong> A team on a run often
          keeps rising. Ride the trend, and be ready to sell before it turns.
        </p>

        <h2 className={h2}>Risk and diversification</h2>
        <p className={p}>
          Diversification means spreading what you own so one bad outcome cannot
          sink you. Put all <Coins value={1000} /> on one team and a single
          elimination wipes you out. Spread it across five to ten teams and you
          can absorb a bad season. A few ways to spread out:
        </p>
        <ul className={ul}>
          <li>Own teams in more than one sport.</li>
          <li>
            Mix favorites, which are safer with less upside, and underdogs,
            which are riskier with more.
          </li>
          <li>Hold some positions to the title and trade others short term.</li>
        </ul>

        <h2 className={h2}>Why practice with play money?</h2>
        <p className={p}>
          Learning with real money is expensive, and most new traders lose money
          in their first year. Play money lets you make the same mistakes for
          free. Because prices track real odds, the decisions still feel real:
          when to buy, when to cut a loss, how much to put on one idea. You find
          out whether you prefer active trading or patient holding long before
          anything real is on the line.
        </p>
        <p className={p}>
          Want the mechanics step by step? Read{' '}
          <Link
            href="/how-to-play"
            className="text-foreground underline underline-offset-4"
          >
            how to play
          </Link>
          , or look up a term in the{' '}
          <Link
            href="/glossary"
            className="text-foreground underline underline-offset-4"
          >
            glossary
          </Link>
          .
        </p>

        <PageCta title="Start learning today.">
          Get the free app and practice with <Coins value={1000} /> of play
          money. No credit card.
        </PageCta>
      </main>

      <LandingFooter />
    </>
  )
}

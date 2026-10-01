import {
  RefreshCw,
  ShoppingBag,
  Smartphone,
  TrendingUp,
  Trophy,
  Users,
} from 'lucide-react'
import type { Metadata } from 'next'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Coins } from '@/components/coin'
import { LandingFooter } from '@/components/landing-footer'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { SiteHeader } from '@/components/marketing/site-header'

export const metadata: Metadata = {
  title: "How to Play - Complete Beginner's Guide",
  description:
    'Learn how to play the sports stock market game. Step-by-step guide to buying, selling, and trading team shares. Start with 1,000 Sporty Coins (SC), free play money with no cash value.',
  keywords: [
    'how to play sports stock market',
    'fantasy sports trading tutorial',
    'learn stock trading game',
    'beginner trading guide',
    'sports stock market tutorial',
  ],
  alternates: {
    canonical: 'https://sportystocks.com/how-to-play',
  },
  openGraph: {
    title: 'How to Play Sporty Stocks | Beginner Guide',
    description:
      'Step-by-step guide to trading NFL, NHL, and NBA team shares. Start with 1,000 Sporty Coins (SC) of play money.',
    url: 'https://sportystocks.com/how-to-play',
  },
}

type Step = {
  title: string
  icon: LucideIcon
  body: ReactNode
}

const STEPS: Step[] = [
  {
    title: 'Get the free app',
    icon: Smartphone,
    body: (
      <>
        Download Sporty Stocks on iOS or Android and sign up in under a minute.
        No credit card. You start with <Coins value={1000} /> of play money
        right away.
      </>
    ),
  },
  {
    title: 'Understand how prices work',
    icon: TrendingUp,
    body: (
      <>
        Prices follow real championship odds from major sportsbooks. A team with
        a 10% chance to win it all costs about <Coins value={9.5} /> (10% ×{' '}
        <Coins value={100} /> payout, minus a 5% market fee). Better odds,
        higher price.
      </>
    ),
  },
  {
    title: 'Buy your first shares',
    icon: ShoppingBag,
    body: (
      <>
        Find the teams you believe in. Tap a team to see its price history and
        title odds, pick how many shares you want and buy. Orders fill instantly
        at the current price.
      </>
    ),
  },
  {
    title: 'Trade all season',
    icon: RefreshCw,
    body: (
      <>
        As teams win and lose, their odds move and so do their prices. Buy when
        a team is undervalued, sell when it is overvalued. Trade as often as you
        like.
      </>
    ),
  },
  {
    title: 'Collect championship payouts',
    icon: Trophy,
    body: (
      <>
        If your team wins the Super Bowl, Stanley Cup or NBA Finals, every share
        you own pays <Coins value={100} />. The trick is buying champions before
        everyone else does.
      </>
    ),
  },
  {
    title: 'Climb the leaderboards',
    icon: Users,
    body: (
      <>
        See how you stack up on the weekly, monthly and all-time leaderboards.
        Follow other fans, check their portfolios and climb the ranks.
      </>
    ),
  },
]

const TIPS = [
  {
    title: 'Spread your coins',
    body: 'Do not put every coin on one team. Spread your shares across several teams to lower your risk.',
  },
  {
    title: 'Buy the dip',
    body: 'When a good team drops a game, its price often falls further than it should. That can be your moment.',
  },
  {
    title: 'Watch the odds',
    body: 'Prices follow championship odds. If you disagree with the sportsbooks, that is your edge.',
  },
  {
    title: 'Sell before elimination',
    body: 'If your team is about to fall out of playoff contention, think about selling before the price crashes.',
  },
]

export default function HowToPlayPage() {
  // Structured Data for SEO
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: 'How to Play Sporty Stocks',
    description:
      'Complete guide to trading sports team shares on Sporty Stocks with Sporty Coins (SC), play money with no cash value',
    totalTime: 'PT5M',
    step: [
      {
        '@type': 'HowToStep',
        position: 1,
        name: 'Get the Free App',
        text: 'Download Sporty Stocks on iOS or Android, sign up for free and receive 1,000 Sporty Coins (SC) of play money to start trading.',
      },
      {
        '@type': 'HowToStep',
        position: 2,
        name: 'Browse the Market',
        text: 'Explore 94 NFL, NHL, and NBA teams. Each team has a price based on its championship odds.',
      },
      {
        '@type': 'HowToStep',
        position: 3,
        name: 'Buy Team Shares',
        text: 'Pick teams you believe will perform well and buy their shares. Prices reflect real championship odds.',
      },
      {
        '@type': 'HowToStep',
        position: 4,
        name: 'Trade Throughout the Season',
        text: 'Buy and sell shares anytime as prices change with team performance and odds updates.',
      },
      {
        '@type': 'HowToStep',
        position: 5,
        name: 'Win Championship Payouts',
        text: 'If a team you own wins its championship, each share pays 100 SC in play money.',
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
      <main className="mx-auto w-full max-w-3xl px-6 py-16 md:py-24">
        <p className="font-mono text-xs uppercase tracking-[0.12em] text-text-3">
          How to play
        </p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-[-0.045em] md:text-6xl">
          How to play Sporty Stocks
        </h1>
        <p className="mt-6 text-lg text-text-2">
          Buy shares in NFL, NHL and NBA teams like real stocks. You start with{' '}
          <Coins value={1000} /> of Sporty Coins (SC), play money with no cash
          value. Trade all season and win big if your teams take the title.
        </p>

        <ol className="mt-12 space-y-4">
          {STEPS.map(({ title, icon: Icon, body }, i) => (
            <li key={title} className="rounded-xl bg-surface p-6">
              <div className="flex items-center justify-between gap-4">
                <span className="font-mono text-xs uppercase tracking-[0.12em] text-text-3">
                  Step {String(i + 1).padStart(2, '0')}
                </span>
                <Icon className="h-5 w-5 text-text-3" aria-hidden="true" />
              </div>
              <h2 className="mt-3 text-xl font-extrabold tracking-[-0.045em] md:text-2xl">
                {title}
              </h2>
              <p className="mt-2 text-text-2">{body}</p>
            </li>
          ))}
        </ol>

        <section className="mt-16">
          <h2 className="text-2xl font-extrabold tracking-[-0.045em] md:text-3xl">
            Trading tips
          </h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {TIPS.map((tip) => (
              <div key={tip.title} className="rounded-xl bg-surface p-6">
                <h3 className="font-bold">{tip.title}</h3>
                <p className="mt-2 text-sm text-text-2">{tip.body}</p>
              </div>
            ))}
          </div>
        </section>

        <p className="mt-10 text-sm text-text-3">
          Sporty Coins are play money. They have no cash value.
        </p>
      </main>

      <section className="dark bg-background text-foreground">
        <div className="mx-auto w-full max-w-3xl px-6 py-16 md:py-24">
          <h2 className="text-3xl font-extrabold tracking-[-0.045em] md:text-5xl">
            Ready to start trading?
          </h2>
          <p className="mt-4 text-lg text-text-2">
            Get the free app, grab your{' '}
            <Coins value={1000} coinClassName="text-white" /> and build your
            portfolio today.
          </p>
          <GetAppButtons inverted className="mt-8" />
        </div>
      </section>

      <LandingFooter />
    </>
  )
}

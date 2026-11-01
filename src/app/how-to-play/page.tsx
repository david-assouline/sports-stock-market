import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import { Coins } from '@/components/coin'
import { LandingFooter } from '@/components/landing-footer'
import { PageCta } from '@/components/marketing/page-cta'
import { SiteHeader } from '@/components/marketing/site-header'

export const metadata: Metadata = {
  title: "How to Play - Complete Beginner's Guide",
  description:
    'Learn how to play the sports stock market game. Step-by-step guide to buying, selling, and trading team shares. Start with 1,000 Sporty Coins (SC).',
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
      'Step-by-step guide to trading team shares across all major sports. Start with 1,000 Sporty Coins (SC).',
    url: 'https://sportystocks.com/how-to-play',
    images: [
      {
        url: '/assets/meta-img.png',
        width: 1200,
        height: 630,
        alt: 'How to play Sporty Stocks',
      },
    ],
  },
  // A page's own openGraph replaces the root's entirely, so the image and the
  // Twitter card are restated here.
  twitter: {
    card: 'summary_large_image',
    title: 'How to Play Sporty Stocks | Beginner Guide',
    description:
      'Step-by-step guide to trading team shares across all major sports. Start with 1,000 Sporty Coins (SC).',
    images: ['/assets/meta-img.png'],
  },
}

const STEPS: { title: string; body: ReactNode }[] = [
  {
    title: 'Get the free app',
    body: (
      <>
        Download Sporty Stocks on iOS or Android and sign up in under a minute.
        You start with <Coins value={1000} />. No credit card.
      </>
    ),
  },
  {
    title: 'Understand the price',
    body: (
      <>
        Prices follow championship odds from major sportsbooks. A team with a
        10% chance to win it all costs about <Coins value={9.5} />: 10% of the{' '}
        <Coins value={100} /> payout, minus a 5% market fee.
      </>
    ),
  },
  {
    title: 'Buy your first shares',
    body: (
      <>
        Tap a team to see its price history and championship odds, choose how
        many shares you want and buy. Orders fill instantly at the current
        price.
      </>
    ),
  },
  {
    title: 'Trade all season',
    body: (
      <>
        As teams win and lose, their odds and prices move. Buy when you think a
        team is underpriced, sell when you think it is overpriced, as often as
        you like.
      </>
    ),
  },
  {
    title: 'Collect the payout',
    body: (
      <>
        If your team wins the championship, every share you own pays{' '}
        <Coins value={100} />. The edge comes from buying the champion before
        everyone else does.
      </>
    ),
  },
  {
    title: 'Climb the leaderboards',
    body: (
      <>
        Weekly, monthly and all-time leaderboards rank players by portfolio
        value. Follow other fans and see what they hold.
      </>
    ),
  },
]

const TIPS = [
  'Spread your coins across several teams so one elimination does not sink you.',
  'When a good team drops a game, its price often falls further than it should.',
  'If you disagree with the sportsbooks, that disagreement is your edge.',
  'Consider selling a team before it falls out of playoff contention.',
]

export default function HowToPlayPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: 'How to Play Sporty Stocks',
    description:
      'Complete guide to trading sports team shares on Sporty Stocks with Sporty Coins (SC)',
    totalTime: 'PT5M',
    step: [
      {
        '@type': 'HowToStep',
        position: 1,
        name: 'Get the Free App',
        text: 'Download Sporty Stocks on iOS or Android, sign up for free and receive 1,000 Sporty Coins (SC) to start trading.',
      },
      {
        '@type': 'HowToStep',
        position: 2,
        name: 'Browse the Market',
        text: 'Explore 124 teams across all major sports. Each team has a price based on its championship odds.',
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
        text: 'If a team you own wins its championship, each share pays 100 SC.',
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
      <main className="mx-auto w-full max-w-2xl px-6 py-16 md:py-24">
        <h1 className="text-4xl font-extrabold tracking-[-0.045em] md:text-6xl">
          How to play Sporty Stocks
        </h1>
        <p className="mt-6 text-xl leading-relaxed text-text-2">
          Buy shares in teams across all major sports like you would buy stocks.
          You start with <Coins value={1000} /> of Sporty Coins (SC).
        </p>

        <ol className="mt-12 divide-y divide-border border-y border-border">
          {STEPS.map(({ title, body }, i) => (
            <li key={title} className="flex gap-5 py-6">
              <span className="w-6 shrink-0 font-mono text-sm text-text-3 tabular-nums">
                {i + 1}
              </span>
              <div>
                <h2 className="text-xl font-extrabold tracking-[-0.045em]">
                  {title}
                </h2>
                <p className="mt-2 text-lg leading-relaxed text-text-2">
                  {body}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <h2 className="mt-14 text-2xl font-extrabold tracking-[-0.045em] md:text-3xl">
          A few tips
        </h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-lg leading-relaxed text-text-2">
          {TIPS.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>

        <PageCta title="Ready to start?">
          Get the free app and build your first portfolio with{' '}
          <Coins value={1000} />.
        </PageCta>
      </main>

      <LandingFooter />
    </>
  )
}

import Link from 'next/link'
import { Check, PieChart, Shield, TrendingDown, TrendingUp } from 'lucide-react'
import type { Metadata } from 'next'

import { Coins } from '@/components/coin'
import { LandingFooter } from '@/components/landing-footer'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { SiteHeader } from '@/components/marketing/site-header'

export const metadata: Metadata = {
  title: 'Learn Stock Trading - Free Educational Game for Students',
  description:
    'Learn how the stock market works through a fun sports game. Perfect for high school and college students. No real money, no risk. Practice trading with 1,000 Sporty Coins (SC), play money with no cash value.',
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
      'Practice trading with play money. Perfect for students learning about the stock market.',
    url: 'https://sportystocks.com/learn',
  },
}

const STRATEGIES = [
  {
    title: 'Buy low, sell high',
    body: 'The classic. Buy when prices are low and sell after they climb. For example, buy a team after a loss drops its price, then sell after a winning streak lifts it.',
  },
  {
    title: 'Value picks',
    body: 'Look for teams you think are undervalued, priced below their real potential. Buy and hold until the market catches up.',
  },
  {
    title: 'Momentum trading',
    body: 'Follow the trend. A team on a winning streak usually keeps rising. Ride it, but be ready to sell before it turns.',
  },
]

const PRACTICE = [
  {
    title: 'No financial risk',
    body: 'Make mistakes and learn from them without losing real money.',
  },
  {
    title: 'Real market moves',
    body: 'Prices follow actual championship odds, so the market feels real.',
  },
  {
    title: 'Build good habits',
    body: 'Practice trading discipline long before real money is ever on the line.',
  },
  {
    title: 'Find your style',
    body: 'Discover whether you like active trading or long-term holding.',
  },
]

const SKILLS = [
  'Reading price charts and trends',
  'Portfolio management',
  'Risk assessment',
  'Market timing',
  'Emotional discipline',
  'Research and analysis',
]

const h2 = 'text-2xl font-extrabold tracking-[-0.045em] md:text-3xl'

export default function LearnPage() {
  // Structured Data for SEO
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
      <main className="mx-auto w-full max-w-3xl px-6 py-16 md:py-24">
        <p className="font-mono text-xs uppercase tracking-[0.12em] text-text-3">
          Learn · For students
        </p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-[-0.045em] md:text-6xl">
          Learn the market through sports.
        </h1>
        <p className="mt-6 text-lg text-text-2">
          A fun, risk-free way to understand how stock markets work.
        </p>

        <section className="mt-12 rounded-xl bg-surface p-6 md:p-8">
          <h2 className="text-xl font-extrabold tracking-[-0.045em]">
            Why learn with Sporty Stocks?
          </h2>
          <p className="mt-3 text-text-2">
            Most market simulators are boring. Sporty Stocks ties market ideas
            to something you already care about: sports. Practice real
            strategies with <Coins value={1000} /> of Sporty Coins (SC), play
            money with no cash value. Zero risk, no credit card.
          </p>
        </section>

        <section className="mt-16">
          <h2 className={h2}>What is a stock market?</h2>
          <p className="mt-4 text-text-2">
            A stock market is where people buy and sell shares in companies, or
            in our case, sports teams. Buy a share and you own a small piece of
            that team.
          </p>
          <div className="mt-6 rounded-xl bg-surface p-6">
            <h3 className="font-bold">How Sporty Stocks works</h3>
            <p className="mt-2 text-sm text-text-2">
              Instead of companies, you trade sports teams. Each team&apos;s
              price is based on its chances of winning the championship. If it
              wins, every share pays <Coins value={100} />. Buy low, sell high,
              or hold all the way to the title.
            </p>
          </div>
        </section>

        <section className="mt-16">
          <h2 className={h2}>How prices change</h2>
          <p className="mt-4 text-text-2">
            In the real stock market, prices move with supply and demand,
            company results and sentiment. In Sporty Stocks, they move with
            championship odds.
          </p>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl bg-surface p-6">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-gain" aria-hidden="true" />
                <h3 className="font-bold">Price goes up when</h3>
              </div>
              <ul className="mt-3 space-y-1.5 text-sm text-text-2">
                <li>The team wins games</li>
                <li>Championship odds improve</li>
                <li>Key players return from injury</li>
                <li>The team makes the playoffs</li>
              </ul>
            </div>
            <div className="rounded-xl bg-surface p-6">
              <div className="flex items-center gap-2">
                <TrendingDown
                  className="h-5 w-5 text-loss"
                  aria-hidden="true"
                />
                <h3 className="font-bold">Price goes down when</h3>
              </div>
              <ul className="mt-3 space-y-1.5 text-sm text-text-2">
                <li>The team loses games</li>
                <li>Championship odds slip</li>
                <li>Key players get injured</li>
                <li>The team is eliminated</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="mt-16">
          <h2 className={h2}>Basic trading strategies</h2>
          <div className="mt-6 space-y-4">
            {STRATEGIES.map((s) => (
              <div key={s.title} className="rounded-xl bg-surface p-6">
                <h3 className="font-bold">{s.title}</h3>
                <p className="mt-2 text-sm text-text-2">{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-16">
          <h2 className={`${h2} flex items-center gap-3`}>
            <PieChart className="h-6 w-6 shrink-0" aria-hidden="true" />
            Risk and diversification
          </h2>
          <p className="mt-4 text-text-2">
            One of the most important ideas in markets is diversification:
            spreading what you own across many assets to lower your risk.
          </p>
          <div className="mt-6 rounded-xl bg-surface p-6">
            <h3 className="font-bold">The problem with going all-in</h3>
            <p className="mt-2 text-sm text-text-2">
              Put all <Coins value={1000} /> on one team and an elimination
              wipes you out. Spread your coins across 5 to 10 teams and one bad
              season will not sink your portfolio.
            </p>
            <h3 className="mt-6 font-bold">Smart diversification</h3>
            <ul className="mt-2 space-y-2 text-sm text-text-2">
              <li>
                <strong className="text-foreground">By sport:</strong> own teams
                from the NFL, NHL and NBA
              </li>
              <li>
                <strong className="text-foreground">By risk:</strong> mix
                favorites (safer, less upside) with underdogs (riskier, more
                upside)
              </li>
              <li>
                <strong className="text-foreground">By timeline:</strong> some
                short-term trades, some championship holds
              </li>
            </ul>
          </div>
        </section>

        <section className="mt-16">
          <h2 className={`${h2} flex items-center gap-3`}>
            <Shield className="h-6 w-6 shrink-0" aria-hidden="true" />
            Why practice with play money?
          </h2>
          <p className="mt-4 text-text-2">
            Learning to trade with real money is expensive. Most new traders
            lose money in their first year. That is why practicing in a
            simulator first is so valuable.
          </p>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {PRACTICE.map((p) => (
              <div key={p.title} className="rounded-xl bg-surface p-6">
                <h3 className="font-bold">{p.title}</h3>
                <p className="mt-2 text-sm text-text-2">{p.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-16">
          <h2 className={h2}>Skills you will learn</h2>
          <ul className="mt-6 grid gap-3 md:grid-cols-2">
            {SKILLS.map((skill) => (
              <li key={skill} className="flex items-center gap-3 text-text-2">
                <Check
                  className="h-4 w-4 shrink-0 text-foreground"
                  aria-hidden="true"
                />
                {skill}
              </li>
            ))}
          </ul>
        </section>
      </main>

      <section className="dark bg-background text-foreground">
        <div className="mx-auto w-full max-w-3xl px-6 py-16 md:py-24">
          <h2 className="text-3xl font-extrabold tracking-[-0.045em] md:text-5xl">
            Start learning today.
          </h2>
          <p className="mt-4 text-lg text-text-2">
            Get the free app and practice real trading strategies with{' '}
            <Coins value={1000} coinClassName="text-white" /> of play money. No
            credit card.
          </p>
          <GetAppButtons inverted className="mt-8" />
          <p className="mt-6 text-sm text-text-3">
            Want the basics first?{' '}
            <Link
              href="/how-to-play"
              className="text-foreground underline underline-offset-4"
            >
              Read the full guide
            </Link>
          </p>
        </div>
      </section>

      <LandingFooter />
    </>
  )
}

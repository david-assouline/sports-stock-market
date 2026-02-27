import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, TrendingUp, RefreshCw, Trophy, Users } from 'lucide-react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: "How to Play - Complete Beginner's Guide",
  description:
    'Learn how to play the sports stock market game. Step-by-step guide to buying, selling, and trading team shares. Start with $10,000 free play money.',
  keywords: [
    'how to play sports stock market',
    'fantasy sports trading tutorial',
    'learn stock trading game',
    'beginner trading guide',
    'sports investing tutorial',
  ],
  alternates: {
    canonical: 'https://sportystocks.com/how-to-play',
  },
  openGraph: {
    title: 'How to Play Sporty Stocks | Beginner Guide',
    description:
      'Step-by-step guide to trading NFL, NHL, and NBA team shares. Start with $10,000 play money.',
    url: 'https://sportystocks.com/how-to-play',
  },
}

export default function HowToPlayPage() {
  // Structured Data for SEO
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: 'How to Play Sporty Stocks',
    description:
      'Complete guide to trading sports team shares on Sporty Stocks',
    totalTime: 'PT5M',
    step: [
      {
        '@type': 'HowToStep',
        position: 1,
        name: 'Create Your Account',
        text: 'Sign up for free and receive $10,000 in virtual play money to start trading.',
      },
      {
        '@type': 'HowToStep',
        position: 2,
        name: 'Browse the Market',
        text: 'Explore 94 NFL, NHL, and NBA teams. Each team has a stock price based on their championship odds.',
      },
      {
        '@type': 'HowToStep',
        position: 3,
        name: 'Buy Team Shares',
        text: 'Select teams you believe will perform well and buy their shares. Prices reflect real championship odds.',
      },
      {
        '@type': 'HowToStep',
        position: 4,
        name: 'Trade Throughout the Season',
        text: 'Buy and sell shares anytime as prices change based on team performance and odds updates.',
      },
      {
        '@type': 'HowToStep',
        position: 5,
        name: 'Win Championship Payouts',
        text: 'If a team you own wins their championship, each share pays out $100 in play money.',
      },
    ],
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="container mx-auto max-w-4xl px-4 py-12 pt-[calc(3rem+var(--safe-area-top))] md:pt-12">
        <div className="mb-6">
          <Button asChild variant="ghost" size="sm">
            <Link href="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Home
            </Link>
          </Button>
        </div>

        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="text-3xl">
              How to Play Sporty Stocks
            </CardTitle>
            <p className="text-muted-foreground">
              Your complete guide to trading sports team shares
            </p>
          </CardHeader>
          <CardContent className="prose prose-sm max-w-none space-y-8">
            {/* Introduction */}
            <section>
              <p className="text-lg text-muted-foreground">
                Sporty Stocks is a fantasy sports game where you trade shares of
                NFL, NHL, and NBA teams like real stocks. You start with $10,000
                in play money, trade throughout the season, and win big if your
                teams win their championships.
              </p>
            </section>

            {/* Step 1 */}
            <section className="rounded-lg border p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold">
                  1
                </div>
                <div>
                  <h2 className="text-xl font-semibold mb-2">
                    Create Your Free Account
                  </h2>
                  <p className="text-muted-foreground mb-4">
                    Sign up takes less than a minute. No credit card required.
                    You will immediately receive $10,000 in virtual play money
                    to start trading.
                  </p>
                  <Button asChild>
                    <Link href="/sign-up">Create Free Account</Link>
                  </Button>
                </div>
              </div>
            </section>

            {/* Step 2 */}
            <section className="rounded-lg border p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold">
                  2
                </div>
                <div>
                  <h2 className="text-xl font-semibold mb-2">
                    Understand How Prices Work
                  </h2>
                  <p className="text-muted-foreground mb-4">
                    Team prices are based on real championship odds from major
                    sportsbooks. A team with a 10% chance to win the
                    championship will be priced around $9.50 (10% × $100 payout
                    minus house edge).
                  </p>
                  <div className="flex items-center gap-2 text-sm">
                    <TrendingUp className="h-4 w-4 text-green-500" />
                    <span className="text-muted-foreground">
                      Better odds = Higher price
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Step 3 */}
            <section className="rounded-lg border p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold">
                  3
                </div>
                <div>
                  <h2 className="text-xl font-semibold mb-2">
                    Buy Your First Shares
                  </h2>
                  <p className="text-muted-foreground">
                    Browse the market and find teams you believe will perform
                    well. Click on a team to see their price history and
                    championship probability, then choose how many shares to
                    buy. Your order executes instantly at the current market
                    price.
                  </p>
                </div>
              </div>
            </section>

            {/* Step 4 */}
            <section className="rounded-lg border p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold">
                  4
                </div>
                <div>
                  <h2 className="text-xl font-semibold mb-2 flex items-center gap-2">
                    <RefreshCw className="h-5 w-5" />
                    Trade Throughout the Season
                  </h2>
                  <p className="text-muted-foreground">
                    As teams win or lose games, their championship odds change
                    and so do their stock prices. Buy low when teams are
                    undervalued and sell high when they are overvalued. There
                    are no restrictions on trading - buy and sell as often as
                    you like.
                  </p>
                </div>
              </div>
            </section>

            {/* Step 5 */}
            <section className="rounded-lg border p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold">
                  5
                </div>
                <div>
                  <h2 className="text-xl font-semibold mb-2 flex items-center gap-2">
                    <Trophy className="h-5 w-5" />
                    Win Championship Payouts
                  </h2>
                  <p className="text-muted-foreground">
                    If a team you own shares in wins their championship (Super
                    Bowl, Stanley Cup, or NBA Finals), each share pays out $100
                    in play money. The key is to buy shares of champions before
                    their price goes up!
                  </p>
                </div>
              </div>
            </section>

            {/* Step 6 */}
            <section className="rounded-lg border p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold">
                  6
                </div>
                <div>
                  <h2 className="text-xl font-semibold mb-2 flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Compete on Leaderboards
                  </h2>
                  <p className="text-muted-foreground">
                    See how you stack up against other traders on the weekly,
                    monthly, and all-time leaderboards. Follow other traders,
                    view their portfolios, and compete to climb the rankings.
                  </p>
                </div>
              </div>
            </section>

            {/* Trading Tips */}
            <section>
              <h2 className="text-2xl font-semibold mb-4">Trading Tips</h2>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-lg bg-muted/50 p-4">
                  <h3 className="font-semibold mb-2">
                    Diversify Your Portfolio
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Do not put all your play money into one team. Spread your
                    investments across multiple teams to reduce risk.
                  </p>
                </div>
                <div className="rounded-lg bg-muted/50 p-4">
                  <h3 className="font-semibold mb-2">Buy the Dip</h3>
                  <p className="text-sm text-muted-foreground">
                    When a good team loses a game, their price often drops more
                    than it should. This can be a buying opportunity.
                  </p>
                </div>
                <div className="rounded-lg bg-muted/50 p-4">
                  <h3 className="font-semibold mb-2">Watch the Odds</h3>
                  <p className="text-sm text-muted-foreground">
                    Prices are based on championship odds. If you disagree with
                    the sportsbooks, that is your edge.
                  </p>
                </div>
                <div className="rounded-lg bg-muted/50 p-4">
                  <h3 className="font-semibold mb-2">
                    Sell Before Elimination
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    If your team is about to be eliminated from playoff
                    contention, consider selling before their price crashes.
                  </p>
                </div>
              </div>
            </section>

            {/* CTA */}
            <section className="text-center rounded-lg border bg-card p-8">
              <h2 className="text-2xl font-bold mb-4">
                Ready to Start Trading?
              </h2>
              <p className="text-muted-foreground mb-6">
                Get your $10,000 in play money and start building your portfolio
                today.
              </p>
              <Button asChild size="lg">
                <Link href="/sign-up">Get Started - It&apos;s Free</Link>
              </Button>
            </section>
          </CardContent>
        </Card>
      </div>
    </>
  )
}

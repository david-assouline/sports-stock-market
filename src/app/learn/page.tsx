import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  ArrowLeft,
  BookOpen,
  TrendingUp,
  TrendingDown,
  PieChart,
  Shield,
  Lightbulb,
} from 'lucide-react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Learn Stock Trading - Free Educational Game for Students',
  description:
    'Learn how the stock market works through a fun sports game. Perfect for high school and college students. No real money, no risk. Practice trading with $10,000 play money.',
  keywords: [
    'learn stock trading free',
    'stock market for students',
    'stock market simulator for teens',
    'practice investing no risk',
    'educational trading game',
    'high school economics',
    'learn investing teenagers',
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

export default function LearnPage() {
  // Structured Data for SEO
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'LearningResource',
    name: 'Learn Stock Trading with Sporty Stocks',
    description:
      'An educational game that teaches stock market concepts through sports team trading',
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

      <div className="container mx-auto max-w-4xl px-4 py-12">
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
            <div className="flex items-center gap-2 text-primary mb-2">
              <BookOpen className="h-5 w-5" />
              <span className="text-sm font-medium">
                Educational Resource for Students
              </span>
            </div>
            <CardTitle className="text-3xl">
              Learn Stock Trading Through Sports
            </CardTitle>
            <p className="text-muted-foreground">
              A fun, risk-free way to understand how stock markets work
            </p>
          </CardHeader>
          <CardContent className="prose prose-sm max-w-none space-y-8">
            {/* Introduction */}
            <section className="rounded-lg bg-primary/5 border border-primary/20 p-6">
              <h2 className="text-xl font-semibold mb-3 flex items-center gap-2">
                <Lightbulb className="h-5 w-5 text-primary" />
                Why Learn Trading with Sporty Stocks?
              </h2>
              <p className="text-muted-foreground mb-0">
                Traditional stock market simulators can be boring. Sporty Stocks
                makes learning fun by connecting market concepts to something
                you already care about - sports. Practice real trading
                strategies with $10,000 in play money, zero risk, and no credit
                card required.
              </p>
            </section>

            {/* What is a Stock Market */}
            <section>
              <h2 className="text-2xl font-semibold mb-4">
                What is a Stock Market?
              </h2>
              <p className="text-muted-foreground mb-4">
                A stock market is a place where people buy and sell ownership
                shares in companies (or in our case, sports teams). When you buy
                a share, you own a small piece of that company or team.
              </p>
              <div className="rounded-lg border p-4 bg-card">
                <h3 className="font-semibold mb-2">How Sporty Stocks Works</h3>
                <p className="text-sm text-muted-foreground">
                  Instead of companies, you trade shares of sports teams. Each
                  team has a price based on their chances of winning the
                  championship. If they win, each share pays out $100. Buy low,
                  sell high, or hold until the championship!
                </p>
              </div>
            </section>

            {/* How Prices Work */}
            <section>
              <h2 className="text-2xl font-semibold mb-4">How Prices Change</h2>
              <p className="text-muted-foreground mb-4">
                In the real stock market, prices change based on supply and
                demand, company performance, and market sentiment. In Sporty
                Stocks, prices change based on championship odds.
              </p>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-lg border p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <TrendingUp className="h-5 w-5 text-green-500" />
                    <h3 className="font-semibold">Price Goes Up When:</h3>
                  </div>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>Team wins games</li>
                    <li>Championship odds improve</li>
                    <li>Key players return from injury</li>
                    <li>Team makes playoffs</li>
                  </ul>
                </div>
                <div className="rounded-lg border p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <TrendingDown className="h-5 w-5 text-red-500" />
                    <h3 className="font-semibold">Price Goes Down When:</h3>
                  </div>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>Team loses games</li>
                    <li>Championship odds worsen</li>
                    <li>Key players get injured</li>
                    <li>Team is eliminated</li>
                  </ul>
                </div>
              </div>
            </section>

            {/* Trading Strategies */}
            <section>
              <h2 className="text-2xl font-semibold mb-4">
                Basic Trading Strategies
              </h2>
              <div className="space-y-4">
                <div className="rounded-lg border p-4">
                  <h3 className="font-semibold mb-2">Buy Low, Sell High</h3>
                  <p className="text-sm text-muted-foreground">
                    The most fundamental strategy. Buy shares when prices are
                    low and sell when they have increased. For example, buy
                    shares of a team after they lose a game (price drops), then
                    sell after they win their next few games (price rises).
                  </p>
                </div>
                <div className="rounded-lg border p-4">
                  <h3 className="font-semibold mb-2">Value Investing</h3>
                  <p className="text-sm text-muted-foreground">
                    Look for teams that you believe are undervalued - their
                    price is lower than it should be based on their true
                    potential. Buy and hold until the market recognizes their
                    value.
                  </p>
                </div>
                <div className="rounded-lg border p-4">
                  <h3 className="font-semibold mb-2">Momentum Trading</h3>
                  <p className="text-sm text-muted-foreground">
                    Follow the trend. When a team is on a winning streak, their
                    price typically keeps rising. Jump on board and ride the
                    momentum, but be ready to sell before it reverses.
                  </p>
                </div>
              </div>
            </section>

            {/* Risk and Diversification */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 flex items-center gap-2">
                <PieChart className="h-6 w-6" />
                Risk and Diversification
              </h2>
              <p className="text-muted-foreground mb-4">
                One of the most important concepts in investing is
                diversification - spreading your investments across multiple
                assets to reduce risk.
              </p>
              <div className="rounded-lg bg-muted/50 p-6">
                <h3 className="font-semibold mb-3">The Problem with All-In</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  If you put all $10,000 into one team and they get eliminated,
                  you lose everything. But if you spread your money across 5-10
                  teams, one team failing will not wipe out your portfolio.
                </p>
                <h3 className="font-semibold mb-3">Smart Diversification</h3>
                <ul className="text-sm text-muted-foreground space-y-2">
                  <li>
                    <strong>By Sport:</strong> Own teams from NFL, NHL, and NBA
                  </li>
                  <li>
                    <strong>By Risk Level:</strong> Mix favorites (safer, lower
                    upside) with underdogs (riskier, higher upside)
                  </li>
                  <li>
                    <strong>By Timeline:</strong> Some for short-term trades,
                    some for championship holds
                  </li>
                </ul>
              </div>
            </section>

            {/* Why Practice is Important */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 flex items-center gap-2">
                <Shield className="h-6 w-6" />
                Why Practice with Play Money?
              </h2>
              <p className="text-muted-foreground mb-4">
                Learning to trade with real money is expensive. Studies show
                most new traders lose money in their first year. That is why
                practicing with a simulator is so valuable.
              </p>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-lg border p-4">
                  <h3 className="font-semibold mb-2">No Financial Risk</h3>
                  <p className="text-sm text-muted-foreground">
                    Make mistakes and learn from them without losing real money.
                  </p>
                </div>
                <div className="rounded-lg border p-4">
                  <h3 className="font-semibold mb-2">Real Market Dynamics</h3>
                  <p className="text-sm text-muted-foreground">
                    Prices based on actual odds give you authentic market
                    experience.
                  </p>
                </div>
                <div className="rounded-lg border p-4">
                  <h3 className="font-semibold mb-2">Build Good Habits</h3>
                  <p className="text-sm text-muted-foreground">
                    Develop trading discipline before real money is on the line.
                  </p>
                </div>
                <div className="rounded-lg border p-4">
                  <h3 className="font-semibold mb-2">Learn Your Style</h3>
                  <p className="text-sm text-muted-foreground">
                    Discover if you prefer active trading or long-term holding.
                  </p>
                </div>
              </div>
            </section>

            {/* Skills You Will Learn */}
            <section>
              <h2 className="text-2xl font-semibold mb-4">
                Skills You Will Learn
              </h2>
              <ul className="grid gap-3 md:grid-cols-2">
                <li className="flex items-center gap-2 text-muted-foreground">
                  <span className="h-2 w-2 rounded-full bg-primary"></span>
                  Reading price charts and trends
                </li>
                <li className="flex items-center gap-2 text-muted-foreground">
                  <span className="h-2 w-2 rounded-full bg-primary"></span>
                  Portfolio management
                </li>
                <li className="flex items-center gap-2 text-muted-foreground">
                  <span className="h-2 w-2 rounded-full bg-primary"></span>
                  Risk assessment
                </li>
                <li className="flex items-center gap-2 text-muted-foreground">
                  <span className="h-2 w-2 rounded-full bg-primary"></span>
                  Market timing
                </li>
                <li className="flex items-center gap-2 text-muted-foreground">
                  <span className="h-2 w-2 rounded-full bg-primary"></span>
                  Emotional discipline
                </li>
                <li className="flex items-center gap-2 text-muted-foreground">
                  <span className="h-2 w-2 rounded-full bg-primary"></span>
                  Research and analysis
                </li>
              </ul>
            </section>

            {/* CTA */}
            <section className="text-center rounded-lg border bg-card p-8">
              <h2 className="text-2xl font-bold mb-4">Start Learning Today</h2>
              <p className="text-muted-foreground mb-6">
                Get $10,000 in play money and start practicing real trading
                strategies. No credit card required.
              </p>
              <div className="flex gap-4 justify-center flex-wrap">
                <Button asChild size="lg">
                  <Link href="/sign-up">Create Free Account</Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href="/how-to-play">Read the Full Guide</Link>
                </Button>
              </div>
            </section>
          </CardContent>
        </Card>
      </div>
    </>
  )
}

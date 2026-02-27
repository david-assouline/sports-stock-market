import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  ArrowLeft,
  Shield,
  TrendingUp,
  Users,
  GraduationCap,
} from 'lucide-react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'About Sporty Stocks - The Sports Stock Market Game',
  description:
    'Sporty Stocks is a fantasy sports game where you trade team shares with play money. Learn about our mission to make trading fun and educational for all ages.',
  alternates: {
    canonical: 'https://sportystocks.com/about',
  },
  openGraph: {
    title: 'About Sporty Stocks | Sports Stock Market Game',
    description:
      'Learn about Sporty Stocks - the free fantasy sports game where you trade NFL, NHL, and NBA team shares with play money.',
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
      'Learn about Sporty Stocks - the free fantasy sports game where you trade NFL, NHL, and NBA team shares with play money.',
    images: ['/assets/meta-img.png'],
  },
}

export default function AboutPage() {
  return (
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
          <CardTitle className="text-3xl">About Sporty Stocks</CardTitle>
          <p className="text-muted-foreground">
            The fun, free way to experience the stock market through sports
          </p>
        </CardHeader>
        <CardContent className="prose prose-sm max-w-none space-y-8">
          {/* What is Sporty Stocks */}
          <section>
            <h2 className="text-2xl font-semibold mb-4">
              What is Sporty Stocks?
            </h2>
            <p className="text-muted-foreground text-lg">
              Sporty Stocks is a fantasy sports game that combines the thrill of
              sports with the excitement of stock market trading. Trade shares
              of 94 professional NFL, NHL, and NBA teams using $10,000 in
              virtual play money. When your team wins their championship, each
              share pays out $100.
            </p>
          </section>

          {/* Our Mission */}
          <section>
            <h2 className="text-2xl font-semibold mb-4">Our Mission</h2>
            <div className="grid gap-6 md:grid-cols-2">
              <div className="flex gap-4">
                <div className="shrink-0">
                  <GraduationCap className="h-8 w-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold mb-2">Make Learning Fun</h3>
                  <p className="text-sm text-muted-foreground">
                    We believe the best way to learn about trading and investing
                    is through hands-on experience. Sporty Stocks lets you
                    practice real market concepts without any financial risk.
                  </p>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="shrink-0">
                  <Shield className="h-8 w-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold mb-2">Keep It Safe</h3>
                  <p className="text-sm text-muted-foreground">
                    No real money means no real risk. This is a game, not
                    gambling. Safe for all ages, including teenagers learning
                    about markets for the first time.
                  </p>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="shrink-0">
                  <TrendingUp className="h-8 w-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold mb-2">Real Market Dynamics</h3>
                  <p className="text-sm text-muted-foreground">
                    Prices are based on real championship odds from sportsbooks.
                    Experience authentic market movements tied to real-world
                    sports performance.
                  </p>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="shrink-0">
                  <Users className="h-8 w-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold mb-2">Build Community</h3>
                  <p className="text-sm text-muted-foreground">
                    Compete on leaderboards, follow other traders, and share
                    your portfolio. Sports are more fun with friends.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Why Play Money */}
          <section className="rounded-lg bg-muted/50 p-6">
            <h2 className="text-2xl font-semibold mb-4">Why Play Money?</h2>
            <p className="text-muted-foreground mb-4">
              We intentionally built Sporty Stocks as a play money game for
              several important reasons:
            </p>
            <ul className="space-y-3">
              <li className="flex items-start gap-3">
                <span className="text-primary font-bold">1.</span>
                <span className="text-muted-foreground">
                  <strong className="text-foreground">
                    Zero Financial Risk
                  </strong>{' '}
                  - Learn to trade without worrying about losing real money.
                  Make mistakes, learn from them, and improve your strategy.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-primary font-bold">2.</span>
                <span className="text-muted-foreground">
                  <strong className="text-foreground">Safe for All Ages</strong>{' '}
                  - Students and teenagers can safely learn about markets
                  without any legal or financial concerns.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-primary font-bold">3.</span>
                <span className="text-muted-foreground">
                  <strong className="text-foreground">Focus on Fun</strong> -
                  When money is on the line, it is stressful. Play money lets
                  you enjoy the game and learn at the same time.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-primary font-bold">4.</span>
                <span className="text-muted-foreground">
                  <strong className="text-foreground">No Gambling</strong> -
                  This is not sports betting. It is a fantasy game with no real
                  money transactions.
                </span>
              </li>
            </ul>
          </section>

          {/* How It Works */}
          <section>
            <h2 className="text-2xl font-semibold mb-4">How Prices Work</h2>
            <p className="text-muted-foreground mb-4">
              Team stock prices are calculated from real championship odds
              published by major sportsbooks. The formula is simple:
            </p>
            <div className="rounded-lg border p-4 bg-card text-center mb-4">
              <p className="font-mono text-lg">
                Price = Championship Probability × $100 × 0.95
              </p>
            </div>
            <p className="text-muted-foreground">
              When a team wins games and their championship odds improve, their
              stock price increases. When they lose or their odds worsen, prices
              decrease. This creates a realistic market simulation tied to
              actual sports performance.
            </p>
          </section>

          {/* Supported Leagues */}
          <section>
            <h2 className="text-2xl font-semibold mb-4">Supported Leagues</h2>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-lg border p-4 text-center">
                <h3 className="text-xl font-bold mb-1">NFL</h3>
                <p className="text-sm text-muted-foreground">32 Teams</p>
                <p className="text-xs text-muted-foreground mt-1">Super Bowl</p>
              </div>
              <div className="rounded-lg border p-4 text-center">
                <h3 className="text-xl font-bold mb-1">NHL</h3>
                <p className="text-sm text-muted-foreground">32 Teams</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Stanley Cup
                </p>
              </div>
              <div className="rounded-lg border p-4 text-center">
                <h3 className="text-xl font-bold mb-1">NBA</h3>
                <p className="text-sm text-muted-foreground">30 Teams</p>
                <p className="text-xs text-muted-foreground mt-1">NBA Finals</p>
              </div>
            </div>
          </section>

          {/* CTA */}
          <section className="text-center rounded-lg border bg-card p-8">
            <h2 className="text-2xl font-bold mb-4">Ready to Start Playing?</h2>
            <p className="text-muted-foreground mb-6">
              Get your $10,000 in play money and join thousands of sports fans
              trading team shares.
            </p>
            <div className="flex gap-4 justify-center flex-wrap">
              <Button asChild size="lg">
                <Link href="/sign-up">Get Started - It&apos;s Free</Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/how-to-play">Learn How to Play</Link>
              </Button>
            </div>
          </section>
        </CardContent>
      </Card>
    </div>
  )
}

import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { TickerBarWrapper } from '@/components/ticker-bar-wrapper'

export default async function HomePage() {
  const { userId } = await auth()

  // If user is authenticated, redirect to home
  if (userId) {
    redirect('/dashboard')
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-background to-muted/20 py-12">
      <div className="container flex max-w-5xl flex-col items-center gap-12 px-4 text-center">
        {/* Hero Section */}
        <div className="flex flex-col items-center gap-6">
          {/* Live Market Ticker */}
          <div className="w-full">
            <div className="rounded-lg overflow-hidden border border-border shadow-sm">
              <TickerBarWrapper />
            </div>
          </div>
          <h1 className="text-balance text-5xl font-bold tracking-tight sm:text-6xl lg:text-7xl">
            Sporty Stocks
          </h1>
          <p className="text-pretty text-lg text-muted-foreground sm:text-xl max-w-2xl">
            Buy shares in your favorite NFL teams. Earn $2 per regular season
            win and cash out $100 per share when your team wins the Big Game.
          </p>

          <div className="flex flex-col gap-4 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/sign-up">Get Started</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/sign-in">Sign In</Link>
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid gap-8 sm:grid-cols-3 w-full max-w-3xl">
          <div className="flex flex-col gap-2">
            <div className="text-4xl font-bold">$100</div>
            <div className="text-sm text-muted-foreground">
              Per Share Big Game Payout
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <div className="text-4xl font-bold">$2</div>
            <div className="text-sm text-muted-foreground">
              Dividend Per Regular Season Win
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <div className="text-4xl font-bold">32 Teams</div>
            <div className="text-sm text-muted-foreground">
              All NFL Teams Available
            </div>
          </div>
        </div>

        {/* How It Works Section */}
        <div className="w-full max-w-3xl mt-8">
          <h2 className="text-3xl font-bold mb-8">How It Works</h2>
          <div className="grid gap-6 sm:grid-cols-2 text-left">
            <div className="flex flex-col gap-2 p-6 rounded-lg border bg-card">
              <div className="text-xl font-semibold">1. Buy Team Shares</div>
              <p className="text-sm text-muted-foreground">
                Purchase shares of NFL teams you believe will perform well
                during the season. Prices fluctuate based on market demand.
              </p>
            </div>
            <div className="flex flex-col gap-2 p-6 rounded-lg border bg-card">
              <div className="text-xl font-semibold">2. Earn Dividends</div>
              <p className="text-sm text-muted-foreground">
                Collect $2 per share for every regular season game your teams
                win. The more they win, the more you earn.
              </p>
            </div>
            <div className="flex flex-col gap-2 p-6 rounded-lg border bg-card">
              <div className="text-xl font-semibold">3. Trade Anytime</div>
              <p className="text-sm text-muted-foreground">
                Buy and sell shares throughout the season. Profit from price
                movements as team performance changes.
              </p>
            </div>
            <div className="flex flex-col gap-2 p-6 rounded-lg border bg-card">
              <div className="text-xl font-semibold">4. Big Game Jackpot</div>
              <p className="text-sm text-muted-foreground">
                If your team wins the Big Game, each share pays out $100. Pick
                the champion and maximize your returns.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

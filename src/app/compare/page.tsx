import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ArrowLeft, ArrowRightLeft } from 'lucide-react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Compare Sports Stocks - Side-by-Side Team Analysis',
  description:
    'Compare NFL, NHL, and NBA team stocks side by side. Analyze championship odds, stock prices, and investment potential across 94 professional sports teams.',
  keywords: [
    'compare sports stocks',
    'team comparison',
    'NFL team comparison',
    'NHL team comparison',
    'NBA team comparison',
    'sports stock analysis',
  ],
  alternates: {
    canonical: 'https://sportystocks.com/compare',
  },
  openGraph: {
    title: 'Compare Sports Stocks | Sporty Stocks',
    description:
      'Side-by-side comparison of NFL, NHL, and NBA team stocks. Analyze prices, odds, and investment potential.',
    url: 'https://sportystocks.com/compare',
    images: [
      {
        url: '/assets/meta-img.png',
        width: 1200,
        height: 630,
        alt: 'Compare Sports Stocks - Sporty Stocks',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Compare Sports Stocks | Sporty Stocks',
    description:
      'Side-by-side comparison of NFL, NHL, and NBA team stocks. Analyze prices, odds, and investment potential.',
    images: ['/assets/meta-img.png'],
  },
}

const leagues = [
  {
    sport: 'nfl',
    name: 'NFL',
    teams: 32,
    championship: 'Super Bowl',
    comparisons: 496,
  },
  {
    sport: 'nhl',
    name: 'NHL',
    teams: 32,
    championship: 'Stanley Cup',
    comparisons: 496,
  },
  {
    sport: 'nba',
    name: 'NBA',
    teams: 30,
    championship: 'NBA Finals',
    comparisons: 435,
  },
]

export default function ComparePage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        name: 'Compare Sports Stocks',
        description: 'Side-by-side comparison of NFL, NHL, and NBA team stocks',
        url: 'https://sportystocks.com/compare',
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: 'https://sportystocks.com',
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Compare',
            item: 'https://sportystocks.com/compare',
          },
        ],
      },
    ],
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="container mx-auto max-w-6xl px-4 py-12">
        <div className="mb-6">
          <Button asChild variant="ghost" size="sm">
            <Link href="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Home
            </Link>
          </Button>
        </div>

        <div className="mb-8">
          <div className="flex items-center gap-2 text-primary mb-2">
            <ArrowRightLeft className="h-5 w-5" />
            <span className="text-sm font-medium">Team Comparison Tool</span>
          </div>
          <h1 className="text-3xl font-bold mb-2">Compare Sports Stocks</h1>
          <p className="text-muted-foreground">
            Analyze NFL, NHL, and NBA team stocks side by side. Compare
            championship odds, current prices, and investment potential to make
            smarter trading decisions.
          </p>
        </div>

        {/* League Selection */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          {leagues.map((league) => (
            <Link key={league.sport} href={`/compare/${league.sport}`}>
              <Card className="hover:bg-muted/50 transition-colors h-full">
                <CardContent className="p-6 text-center">
                  <h2 className="text-2xl font-bold mb-2">{league.name}</h2>
                  <p className="text-sm text-muted-foreground mb-1">
                    {league.teams} Teams &bull; {league.championship}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {league.comparisons.toLocaleString()} matchup comparisons
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        {/* How It Works */}
        <Card className="mb-10">
          <CardContent className="p-6">
            <h2 className="text-xl font-bold mb-4">
              How Team Comparisons Work
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <h3 className="font-semibold mb-1">Current Price</h3>
                <p className="text-sm text-muted-foreground">
                  See how each team is priced based on their championship
                  probability. Lower prices mean higher potential returns.
                </p>
              </div>
              <div>
                <h3 className="font-semibold mb-1">Championship Odds</h3>
                <p className="text-sm text-muted-foreground">
                  Compare the chances each team has of winning their league
                  championship based on real sportsbook data.
                </p>
              </div>
              <div>
                <h3 className="font-semibold mb-1">Investment Analysis</h3>
                <p className="text-sm text-muted-foreground">
                  Evaluate which team offers better value based on implied ROI,
                  recent price trends, and overall potential.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* CTA */}
        <Card className="text-center p-8">
          <h2 className="text-2xl font-bold mb-4">Ready to Trade?</h2>
          <p className="text-muted-foreground mb-6">
            Compare teams, pick your favorites, and start trading with $10,000
            in play money.
          </p>
          <div className="flex gap-4 justify-center flex-wrap">
            <Button asChild size="lg">
              <Link href="/sign-up">Start Trading Free</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/market">View Live Market</Link>
            </Button>
          </div>
        </Card>
      </div>
    </>
  )
}

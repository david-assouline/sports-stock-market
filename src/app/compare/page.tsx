import Link from 'next/link'
import { LandingFooter } from '@/components/landing-footer'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { SiteHeader } from '@/components/marketing/site-header'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Compare Sports Stocks - Side-by-Side Team Analysis',
  description:
    'Compare NFL, NHL, and NBA team stocks side by side. See championship odds and share prices for 94 professional sports teams, head to head.',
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
      'Side-by-side comparison of NFL, NHL, and NBA team stocks. Prices and championship odds, head to head.',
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
      'Side-by-side comparison of NFL, NHL, and NBA team stocks. Prices and championship odds, head to head.',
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

      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-6 py-12">
        <div className="mb-8">
          <p className="mb-3 font-mono text-xs uppercase tracking-[0.12em] text-text-3">
            Head to head
          </p>
          <h1 className="mb-2 text-4xl font-extrabold tracking-[-0.045em]">
            Compare Sports Stocks
          </h1>
          <p className="max-w-2xl text-text-2">
            Put any two NFL, NHL or NBA teams side by side. Championship odds,
            share prices and recent form, all in one place.
          </p>
        </div>

        {/* League Selection */}
        <div className="mb-10 grid grid-cols-1 gap-4 md:grid-cols-3">
          {leagues.map((league) => (
            <Link
              key={league.sport}
              href={`/compare/${league.sport}`}
              className="h-full rounded-xl bg-surface p-6 text-center transition-colors hover:bg-border"
            >
              <h2 className="mb-2 font-mono text-2xl font-semibold">
                {league.name}
              </h2>
              <p className="mb-1 text-sm text-text-2">
                {league.teams} teams &bull; {league.championship}
              </p>
              <p className="text-xs text-text-3">
                {league.comparisons.toLocaleString()} matchups
              </p>
            </Link>
          ))}
        </div>

        {/* How It Works */}
        <section className="mb-10 rounded-xl bg-surface p-6">
          <h2 className="mb-4 text-2xl font-extrabold tracking-[-0.045em]">
            How Team Comparisons Work
          </h2>
          <div className="grid gap-6 md:grid-cols-3">
            <div>
              <h3 className="mb-1 font-semibold">Current price</h3>
              <p className="text-sm text-text-2">
                Each team is priced from its championship odds. Long shots are
                cheap, favorites cost more.
              </p>
            </div>
            <div>
              <h3 className="mb-1 font-semibold">Championship odds</h3>
              <p className="text-sm text-text-2">
                The chance each team wins its league title, from real sportsbook
                data.
              </p>
            </div>
            <div>
              <h3 className="mb-1 font-semibold">The upside</h3>
              <p className="text-sm text-text-2">
                A title pays 100 SC per share. See how much each team could pay
                back, and how its price has moved lately.
              </p>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="dark rounded-xl bg-background p-8 text-center text-foreground">
          <h2 className="mb-3 text-3xl font-extrabold tracking-[-0.045em]">
            Pick a side.
          </h2>
          <p className="mb-6 text-text-2">
            Back your teams in the app with 1,000 Sporty Coins. Free play money,
            no cash value.
          </p>
          <GetAppButtons inverted className="justify-center" />
        </section>
      </main>
      <LandingFooter />
    </>
  )
}

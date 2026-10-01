import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { LandingFooter } from '@/components/landing-footer'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { SiteHeader } from '@/components/marketing/site-header'
import type { Metadata } from 'next'
import { createClient } from '@supabase/supabase-js'
import { TeamAvatar } from '@/components/team-avatar'
import { normalizeMatchupSlug } from '@/lib/utils/comparison'
import type { Database, Sport } from '@/lib/supabase/types'

function createStaticClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

interface SportComparePageProps {
  params: Promise<{ sport: string }>
}

const sportConfig: Record<
  string,
  { name: string; fullName: string; championship: string; sport: Sport }
> = {
  nfl: {
    name: 'NFL',
    fullName: 'National Football League',
    championship: 'Super Bowl',
    sport: 'NFL',
  },
  nhl: {
    name: 'NHL',
    fullName: 'National Hockey League',
    championship: 'Stanley Cup',
    sport: 'NHL',
  },
  nba: {
    name: 'NBA',
    fullName: 'National Basketball Association',
    championship: 'NBA Finals',
    sport: 'NBA',
  },
}

export function generateStaticParams() {
  return [{ sport: 'nfl' }, { sport: 'nhl' }, { sport: 'nba' }]
}

export async function generateMetadata({
  params,
}: SportComparePageProps): Promise<Metadata> {
  const { sport } = await params
  const config = sportConfig[sport.toLowerCase()]

  if (!config) {
    return { title: 'Sport Not Found' }
  }

  const title = `Compare ${config.name} Team Stocks - Side-by-Side Analysis`
  const description = `Compare all ${config.name} team stocks side by side. See ${config.championship} odds and share prices for every ${config.name} team on the sports stock market, head to head.`

  return {
    title,
    description,
    alternates: {
      canonical: `https://sportystocks.com/compare/${sport.toLowerCase()}`,
    },
    openGraph: {
      title,
      description,
      url: `https://sportystocks.com/compare/${sport.toLowerCase()}`,
      images: [
        {
          url: '/assets/meta-img.png',
          width: 1200,
          height: 630,
          alt: `Compare ${config.name} Team Stocks`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ['/assets/meta-img.png'],
    },
  }
}

export default async function SportComparePage({
  params,
}: SportComparePageProps) {
  const { sport } = await params
  const config = sportConfig[sport.toLowerCase()]

  if (!config) {
    notFound()
  }

  const supabase = createStaticClient()
  const { data: teams } = await supabase
    .from('teams')
    .select('id, full_name, team_abbreviation, color')
    .eq('sport', config.sport)
    .order('full_name')

  if (!teams || teams.length === 0) {
    notFound()
  }

  // Generate featured matchups (first 12 alphabetical pairs)
  const featuredMatchups = []
  for (let i = 0; i < Math.min(teams.length, 6); i++) {
    for (let j = i + 1; j < Math.min(teams.length, 6); j++) {
      if (featuredMatchups.length >= 12) break
      const t1 = teams[i]!
      const t2 = teams[j]!
      featuredMatchups.push({
        team1: t1,
        team2: t2,
        slug: normalizeMatchupSlug(t1.team_abbreviation, t2.team_abbreviation),
      })
    }
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: `Compare ${config.name} Team Stocks`,
        description: `Side-by-side comparison of all ${config.name} team stocks`,
        url: `https://sportystocks.com/compare/${sport.toLowerCase()}`,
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
          {
            '@type': 'ListItem',
            position: 3,
            name: config.name,
            item: `https://sportystocks.com/compare/${sport.toLowerCase()}`,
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
        <div className="mb-6">
          <Link
            href="/compare"
            className="-ml-3 inline-flex h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-text-2 hover:bg-surface hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            All Comparisons
          </Link>
        </div>

        <div className="mb-8">
          <p className="mb-3 font-mono text-xs uppercase tracking-[0.12em] text-text-3">
            {config.name} head to head
          </p>
          <h1 className="mb-2 text-4xl font-extrabold tracking-[-0.045em]">
            Compare {config.name} Team Stocks
          </h1>
          <p className="max-w-2xl text-text-2">
            Pick any two {config.name} teams and see their share prices and{' '}
            {config.championship} odds side by side.
          </p>
        </div>

        {/* Teams Grid */}
        <section className="mb-10">
          <h2 className="mb-4 text-2xl font-extrabold tracking-[-0.045em]">
            All {config.name} Teams
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {teams.map((team) => (
              <Link
                key={team.id}
                href={`/teams/${sport.toLowerCase()}/${team.team_abbreviation.toLowerCase()}`}
                className="flex items-center gap-3 rounded-xl bg-surface p-3 transition-colors hover:bg-border"
              >
                <TeamAvatar
                  ticker={team.team_abbreviation}
                  color={team.color}
                  size="sm"
                  alt={`${team.full_name} logo`}
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {team.full_name}
                  </p>
                  <p className="font-mono text-xs text-text-3">
                    {team.team_abbreviation}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Featured Matchups */}
        <section className="mb-10">
          <h2 className="mb-4 text-2xl font-extrabold tracking-[-0.045em]">
            Popular {config.name} Comparisons
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {featuredMatchups.map((matchup) => (
              <Link
                key={matchup.slug}
                href={`/compare/${sport.toLowerCase()}/${matchup.slug}`}
                className="flex items-center justify-between rounded-xl bg-surface p-4 transition-colors hover:bg-border"
              >
                <div className="flex items-center gap-2">
                  <TeamAvatar
                    ticker={matchup.team1.team_abbreviation}
                    color={matchup.team1.color}
                    size="sm"
                    alt={matchup.team1.full_name}
                  />
                  <span className="font-mono text-sm font-semibold">
                    {matchup.team1.team_abbreviation}
                  </span>
                </div>
                <span className="text-xs font-medium text-text-3">vs</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-semibold">
                    {matchup.team2.team_abbreviation}
                  </span>
                  <TeamAvatar
                    ticker={matchup.team2.team_abbreviation}
                    color={matchup.team2.color}
                    size="sm"
                    alt={matchup.team2.full_name}
                  />
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="dark rounded-xl bg-background p-8 text-center text-foreground">
          <h2 className="mb-3 text-3xl font-extrabold tracking-[-0.045em]">
            Back your {config.name} team.
          </h2>
          <p className="mb-6 text-text-2">
            Start with 1,000 Sporty Coins in the app. Free play money, no cash
            value.
          </p>
          <GetAppButtons inverted className="justify-center" />
        </section>
      </main>
      <LandingFooter />
    </>
  )
}

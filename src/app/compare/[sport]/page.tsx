import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { LandingFooter } from '@/components/landing-footer'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { SiteHeader } from '@/components/marketing/site-header'
import type { Metadata } from 'next'
import { createClient } from '@supabase/supabase-js'
import { TeamAvatar } from '@/components/team-avatar'
import { getDivisionPairs } from '@/lib/services/website-data'
import type { Database } from '@/lib/supabase/types'
import { COMPARE_SPORTS, getCompareSport } from '../sports'

function createStaticClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

// The team list rarely changes; refresh daily.
export const revalidate = 86400
// Only the listed sports exist; any other slug is a 404.
export const dynamicParams = false

interface SportComparePageProps {
  params: Promise<{ sport: string }>
}

export function generateStaticParams() {
  return COMPARE_SPORTS.map(({ slug }) => ({ sport: slug }))
}

export async function generateMetadata({
  params,
}: SportComparePageProps): Promise<Metadata> {
  const { sport } = await params
  const page = getCompareSport(sport)
  if (!page) return { title: 'Sport Not Found' }

  const title = `Compare ${page.label} Stocks - Teams Head to Head`
  const description = `Compare any two ${page.noun} teams side by side. Share prices and championship odds on the sports stock market, head to head.`
  const url = `https://sportystocks.com/compare/${page.slug}`

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      images: [
        {
          url: '/assets/meta-img.png',
          width: 1200,
          height: 630,
          alt: `Compare ${page.noun} stocks`,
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
  const page = getCompareSport(sport)
  if (!page) notFound()

  const supabase = createStaticClient()
  const { data: teams } = await supabase
    .from('teams')
    .select('id, full_name, team_abbreviation, color, secondary_color')
    .eq('sport', page.sport)
    .order('full_name')

  if (!teams || teams.length === 0) {
    notFound()
  }

  // Division rivalries, grouped by division: the matchups that are indexed.
  const divisionPairs = await getDivisionPairs(page.sport)
  const byAbbr = new Map(
    teams.map((t) => [t.team_abbreviation.toLowerCase(), t])
  )
  const divisions = new Map<
    string,
    {
      team1: (typeof teams)[number]
      team2: (typeof teams)[number]
      slug: string
    }[]
  >()
  for (const [slug, division] of [...divisionPairs].sort()) {
    const [a, b] = slug.split('-vs-')
    const team1 = a ? byAbbr.get(a) : undefined
    const team2 = b ? byAbbr.get(b) : undefined
    if (!team1 || !team2) continue
    divisions.set(division, [
      ...(divisions.get(division) ?? []),
      { team1, team2, slug },
    ])
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: `Compare ${page.label} Stocks`,
        description: `Side-by-side comparison of ${page.noun} team stocks`,
        url: `https://sportystocks.com/compare/${page.slug}`,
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
            name: page.label,
            item: `https://sportystocks.com/compare/${page.slug}`,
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
      <main className="mx-auto w-full max-w-4xl px-6 py-12">
        <Link
          href="/compare"
          className="-ml-3 mb-6 inline-flex h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-text-2 hover:bg-surface hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          All sports
        </Link>

        <h1 className="mb-2 text-4xl font-extrabold tracking-[-0.045em]">
          Compare {page.noun} stocks
        </h1>
        <p className="mb-10 max-w-2xl text-text-2">
          Pick any two {page.noun} teams and see their share prices and
          championship odds side by side.
        </p>

        {[...divisions].map(([division, matchups]) => (
          <section key={division} className="mb-10">
            <h2 className="mb-4 text-xl font-extrabold tracking-[-0.045em]">
              {division}
            </h2>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {matchups.map((matchup) => (
                <li key={matchup.slug}>
                  <Link
                    href={`/compare/${page.slug}/${matchup.slug}`}
                    className="flex min-h-14 items-center justify-between rounded-lg bg-surface px-4 transition-colors hover:bg-border"
                  >
                    <span className="flex items-center gap-2">
                      <TeamAvatar
                        ticker={matchup.team1.team_abbreviation}
                        color={matchup.team1.color}
                        secondary={matchup.team1.secondary_color}
                        size="sm"
                        alt={matchup.team1.full_name}
                      />
                      <span className="font-mono text-sm font-semibold">
                        {matchup.team1.team_abbreviation}
                      </span>
                    </span>
                    <span className="text-xs text-text-3">vs</span>
                    <span className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold">
                        {matchup.team2.team_abbreviation}
                      </span>
                      <TeamAvatar
                        ticker={matchup.team2.team_abbreviation}
                        color={matchup.team2.color}
                        secondary={matchup.team2.secondary_color}
                        size="sm"
                        alt={matchup.team2.full_name}
                      />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section className="mb-12">
          <h2 className="mb-4 text-xl font-extrabold tracking-[-0.045em]">
            Teams
          </h2>
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 md:grid-cols-4">
            {teams.map((team) => (
              <Link
                key={team.id}
                href={`/teams/${page.slug}/${team.team_abbreviation.toLowerCase()}`}
                className="flex min-h-11 items-center gap-3 rounded-lg p-2 transition-colors hover:bg-surface"
              >
                <TeamAvatar
                  ticker={team.team_abbreviation}
                  color={team.color}
                  secondary={team.secondary_color}
                  size="sm"
                  alt={`${team.full_name} logo`}
                />
                <span className="truncate text-sm font-semibold">
                  {team.full_name}
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="border-t border-border pt-10 text-center">
          <h2 className="mb-3 text-3xl font-extrabold tracking-[-0.045em]">
            Back your {page.noun} team.
          </h2>
          <p className="mb-6 text-text-2">
            Start with 1,000 Sporty Coins in the app.
          </p>
          <GetAppButtons className="justify-center" />
        </section>
      </main>
      <LandingFooter />
    </>
  )
}

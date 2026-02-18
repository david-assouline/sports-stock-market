import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ArrowLeft, ArrowRightLeft } from 'lucide-react'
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
  const description = `Compare all ${config.name} team stocks side by side. Analyze ${config.championship} odds, prices, and investment potential for every ${config.name} team on the sports stock market.`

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

      <div className="container mx-auto max-w-6xl px-4 py-12">
        <div className="mb-6">
          <Button asChild variant="ghost" size="sm">
            <Link href="/compare">
              <ArrowLeft className="mr-2 h-4 w-4" />
              All Comparisons
            </Link>
          </Button>
        </div>

        <div className="mb-8">
          <div className="flex items-center gap-2 text-primary mb-2">
            <ArrowRightLeft className="h-5 w-5" />
            <span className="text-sm font-medium">
              {config.name} Team Comparisons
            </span>
          </div>
          <h1 className="text-3xl font-bold mb-2">
            Compare {config.name} Team Stocks
          </h1>
          <p className="text-muted-foreground">
            Select any two {config.name} teams to compare their stock prices,{' '}
            {config.championship} odds, and investment potential side by side.
          </p>
        </div>

        {/* Teams Grid */}
        <section className="mb-10">
          <h2 className="text-xl font-bold mb-4">All {config.name} Teams</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {teams.map((team) => (
              <Link
                key={team.id}
                href={`/teams/${sport.toLowerCase()}/${team.team_abbreviation.toLowerCase()}`}
              >
                <Card className="hover:bg-muted/50 transition-colors">
                  <CardContent className="p-3 flex items-center gap-3">
                    <TeamAvatar
                      ticker={team.team_abbreviation}
                      color={team.color}
                      size="sm"
                      alt={`${team.full_name} logo`}
                    />
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">
                        {team.full_name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {team.team_abbreviation}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>

        {/* Featured Matchups */}
        <section className="mb-10">
          <h2 className="text-xl font-bold mb-4">
            Popular {config.name} Comparisons
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {featuredMatchups.map((matchup) => (
              <Link
                key={matchup.slug}
                href={`/compare/${sport.toLowerCase()}/${matchup.slug}`}
              >
                <Card className="hover:bg-muted/50 transition-colors">
                  <CardContent className="p-4 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <TeamAvatar
                        ticker={matchup.team1.team_abbreviation}
                        color={matchup.team1.color}
                        size="sm"
                        alt={matchup.team1.full_name}
                      />
                      <span className="text-sm font-medium">
                        {matchup.team1.team_abbreviation}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground font-medium">
                      vs
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">
                        {matchup.team2.team_abbreviation}
                      </span>
                      <TeamAvatar
                        ticker={matchup.team2.team_abbreviation}
                        color={matchup.team2.color}
                        size="sm"
                        alt={matchup.team2.full_name}
                      />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>

        {/* CTA */}
        <Card className="text-center p-8">
          <h2 className="text-2xl font-bold mb-4">
            Trade {config.name} Team Stocks
          </h2>
          <p className="text-muted-foreground mb-6">
            Compare teams, analyze the odds, and start trading with $10,000 in
            play money. No credit card required.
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

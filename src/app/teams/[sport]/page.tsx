import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import type { Metadata } from 'next'
import { getTeamsBySport } from '@/lib/supabase/repositories/team'
import { TeamAvatar } from '@/components/team-avatar'
import type { Sport } from '@/lib/supabase/types'

interface SportPageProps {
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
  mlb: {
    name: 'MLB',
    fullName: 'Major League Baseball',
    championship: 'World Series',
    sport: 'MLB',
  },
}

export async function generateStaticParams() {
  return [
    { sport: 'nfl' },
    { sport: 'nhl' },
    { sport: 'nba' },
    { sport: 'mlb' },
  ]
}
// Sport-specific SEO configurations
const sportSeoConfig: Record<
  string,
  { title: string; description: string; keywords: string[] }
> = {
  nfl: {
    title: 'NFL Sports Stocks - Trade All 32 NFL Team Shares',
    description:
      'Back all 32 NFL teams on the sports stock market. Share prices move with Super Bowl championship odds. Free to play with Sporty Coins.',
    keywords: [
      'NFL sports stocks',
      'NFL stock market',
      'trade NFL teams',
      'Super Bowl stocks',
    ],
  },
  nhl: {
    title: 'NHL Sports Stocks - Trade All 32 NHL Team Shares',
    description:
      'Back all 32 NHL teams on the sports stock market. Share prices move with Stanley Cup championship odds. Free to play with Sporty Coins.',
    keywords: [
      'sporty trader nhl',
      'NHL sports stocks',
      'NHL stock market',
      'trade NHL teams',
      'Stanley Cup stocks',
    ],
  },
  nba: {
    title: 'NBA Sports Stocks - Trade All 30 NBA Team Shares',
    description:
      'Back all 30 NBA teams on the sports stock market. Share prices move with NBA Finals championship odds. Free to play with Sporty Coins.',
    keywords: [
      'NBA sports stocks',
      'NBA stock market',
      'trade NBA teams',
      'NBA Finals stocks',
    ],
  },
  mlb: {
    title: 'MLB Sports Stocks - Trade All 30 MLB Team Shares',
    description:
      'Back all 30 MLB teams on the sports stock market. Share prices move with World Series championship odds. Free to play with Sporty Coins.',
    keywords: [
      'MLB sports stocks',
      'MLB stock market',
      'trade MLB teams',
      'World Series stocks',
    ],
  },
}

export async function generateMetadata({
  params,
}: SportPageProps): Promise<Metadata> {
  const { sport } = await params
  const config = sportConfig[sport.toLowerCase()]
  const seoConfig = sportSeoConfig[sport.toLowerCase()]

  if (!config || !seoConfig) {
    return { title: 'Sport Not Found' }
  }

  return {
    title: seoConfig.title,
    description: seoConfig.description,
    keywords: seoConfig.keywords,
    alternates: {
      canonical: `https://sportystocks.com/teams/${sport.toLowerCase()}`,
    },
    openGraph: {
      title: seoConfig.title,
      description: seoConfig.description,
      url: `https://sportystocks.com/teams/${sport.toLowerCase()}`,
      images: [
        {
          url: '/assets/meta-img.png',
          width: 1200,
          height: 630,
          alt: `${config.name} Sports Stocks - Trade ${config.name} Team Shares`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: seoConfig.title,
      description: seoConfig.description,
      images: ['/assets/meta-img.png'],
    },
  }
}

// Sport-specific page content
const sportPageContent: Record<
  string,
  { h1: string; subtitle: string; ctaTitle: string; ctaText: string }
> = {
  nfl: {
    h1: 'NFL Sports Stocks',
    subtitle:
      'All 32 NFL teams on the sports stock market. Prices follow Super Bowl championship odds.',
    ctaTitle: 'Back your NFL team.',
    ctaText:
      'Start with 1,000 Sporty Coins in the app. If your team wins the Super Bowl, every share pays 100 SC.',
  },
  nhl: {
    h1: 'NHL Sports Stocks',
    subtitle:
      'All 32 NHL teams on the sports stock market. Prices follow Stanley Cup championship odds.',
    ctaTitle: 'Back your NHL team.',
    ctaText:
      'Start with 1,000 Sporty Coins in the app. If your team lifts the Stanley Cup, every share pays 100 SC.',
  },
  nba: {
    h1: 'NBA Sports Stocks',
    subtitle:
      'All 30 NBA teams on the sports stock market. Prices follow NBA Finals championship odds.',
    ctaTitle: 'Back your NBA team.',
    ctaText:
      'Start with 1,000 Sporty Coins in the app. If your team wins the NBA Finals, every share pays 100 SC.',
  },
  mlb: {
    h1: 'MLB Sports Stocks',
    subtitle:
      'All 30 MLB teams on the sports stock market. Prices follow World Series championship odds.',
    ctaTitle: 'Back your MLB team.',
    ctaText:
      'Start with 1,000 Sporty Coins in the app. If your team wins the World Series, every share pays 100 SC.',
  },
}

export default async function SportPage({ params }: SportPageProps) {
  const { sport } = await params
  const config = sportConfig[sport.toLowerCase()]
  const pageContent = sportPageContent[sport.toLowerCase()]

  if (!config || !pageContent) {
    notFound()
  }

  const teams = await getTeamsBySport(config.sport)
  const sortedTeams = teams.sort((a, b) =>
    a.full_name.localeCompare(b.full_name)
  )

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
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
            name: 'Teams',
            item: 'https://sportystocks.com/teams',
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: config.name,
            item: `https://sportystocks.com/teams/${sport.toLowerCase()}`,
          },
        ],
      },
      {
        '@type': 'ItemList',
        name: `${config.name} Teams`,
        numberOfItems: sortedTeams.length,
        itemListElement: sortedTeams.map((team, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: team.full_name,
          url: `https://sportystocks.com/teams/${sport.toLowerCase()}/${team.team_abbreviation.toLowerCase()}`,
        })),
      },
    ],
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="mx-auto w-full max-w-6xl px-6 py-12">
        <div className="mb-6">
          <Link
            href="/teams"
            className="-ml-3 inline-flex h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-text-2 hover:bg-surface hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            All Teams
          </Link>
        </div>

        <div className="mb-8">
          <p className="mb-3 font-mono text-xs uppercase tracking-[0.12em] text-text-3">
            {config.name} · {config.championship}
          </p>
          <h1 className="mb-2 text-4xl font-extrabold tracking-[-0.045em]">
            {pageContent.h1}
          </h1>
          <p className="text-text-2">{pageContent.subtitle}</p>
        </div>

        {/* Teams Grid */}
        <div className="mb-10 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {sortedTeams.map((team) => (
            <Link
              key={team.id}
              href={`/teams/${sport.toLowerCase()}/${team.team_abbreviation.toLowerCase()}`}
              className="flex h-full items-center gap-4 rounded-xl bg-surface p-4 transition-colors hover:bg-border"
            >
              <TeamAvatar
                ticker={team.team_abbreviation}
                color={team.color}
                size="md"
                alt={`${team.full_name} logo`}
              />
              <div className="min-w-0">
                <p className="truncate font-semibold">{team.full_name}</p>
                <p className="font-mono text-xs text-text-3">
                  {team.team_abbreviation}
                </p>
              </div>
            </Link>
          ))}
        </div>

        {/* CTA */}
        <section className="dark rounded-xl bg-background p-8 text-center text-foreground">
          <h2 className="mb-3 text-3xl font-extrabold tracking-[-0.045em]">
            {pageContent.ctaTitle}
          </h2>
          <p className="mb-6 text-text-2">{pageContent.ctaText}</p>
          <GetAppButtons inverted className="justify-center" />
        </section>
      </div>
    </>
  )
}

import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ArrowLeft } from 'lucide-react'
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
      'Trade NFL sports stocks on the sports stock market. Buy and sell all 32 NFL team shares. Super Bowl odds and prices. Be a sporty trader for NFL teams.',
    keywords: [
      'NFL sports stocks',
      'NFL stock market',
      'trade NFL teams',
      'Super Bowl stocks',
    ],
  },
  nhl: {
    title: 'NHL Sports Stocks - Sporty Trader NHL | Trade All 32 Teams',
    description:
      'Sporty trader NHL - trade all 32 NHL team stocks on the sports stock market. Stanley Cup odds, live prices, and NHL sports stocks trading. The best NHL sporty trades.',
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
      'Trade NBA sports stocks on the sports stock market. Buy and sell all 30 NBA team shares. NBA Finals odds and prices. Be a sporty trader for NBA teams.',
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
      'Trade MLB sports stocks on the sports stock market. Buy and sell all 30 MLB team shares. World Series odds and prices. Be a sporty trader for MLB teams.',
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
      'Trade sports stocks for all 32 NFL teams on the sports stock market. Prices based on Super Bowl championship odds.',
    ctaTitle: 'Trade NFL Sports Stocks',
    ctaText:
      'Become a sporty trader for NFL teams. Get $10,000 play money and start trading NFL sports stocks today.',
  },
  nhl: {
    h1: 'NHL Sports Stocks - Sporty Trader NHL',
    subtitle:
      'The best place for sporty trader NHL action. Trade sports stocks for all 32 NHL teams based on Stanley Cup odds.',
    ctaTitle: 'Become a Sporty Trader for NHL',
    ctaText:
      'Join thousands of sporty traders buying and selling NHL sports stocks. Make sporty trades with $10,000 play money.',
  },
  nba: {
    h1: 'NBA Sports Stocks',
    subtitle:
      'Trade sports stocks for all 30 NBA teams on the sports stock market. Prices based on NBA Finals championship odds.',
    ctaTitle: 'Trade NBA Sports Stocks',
    ctaText:
      'Become a sporty trader for NBA teams. Get $10,000 play money and start trading NBA sports stocks today.',
  },
  mlb: {
    h1: 'MLB Sports Stocks',
    subtitle:
      'Trade sports stocks for all 30 MLB teams on the sports stock market. Prices based on World Series championship odds.',
    ctaTitle: 'Trade MLB Sports Stocks',
    ctaText:
      'Become a sporty trader for MLB teams. Get $10,000 play money and start trading MLB sports stocks today.',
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
      <div className="container mx-auto max-w-6xl px-4 py-12">
        <div className="mb-6">
          <Button asChild variant="ghost" size="sm">
            <Link href="/teams">
              <ArrowLeft className="mr-2 h-4 w-4" />
              All Teams
            </Link>
          </Button>
        </div>

        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">{pageContent.h1}</h1>
          <p className="text-muted-foreground">{pageContent.subtitle}</p>
        </div>

        {/* Teams Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-8">
          {sortedTeams.map((team) => (
            <Link
              key={team.id}
              href={`/teams/${sport.toLowerCase()}/${team.team_abbreviation.toLowerCase()}`}
            >
              <Card className="hover:bg-muted/50 transition-colors h-full">
                <CardContent className="p-4 flex items-center gap-4">
                  <TeamAvatar
                    ticker={team.team_abbreviation}
                    color={team.color}
                    size="md"
                    alt={`${team.full_name} logo`}
                  />
                  <div>
                    <p className="font-semibold">{team.full_name}</p>
                    <p className="text-sm text-muted-foreground">
                      {team.team_abbreviation}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        {/* CTA */}
        <Card className="text-center p-8">
          <h2 className="text-2xl font-bold mb-4">{pageContent.ctaTitle}</h2>
          <p className="text-muted-foreground mb-6">{pageContent.ctaText}</p>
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

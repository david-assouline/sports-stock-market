import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, TrendingUp, TrendingDown, Trophy } from 'lucide-react'
import type { Metadata } from 'next'
import { createClient } from '@supabase/supabase-js'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { getTeamByAbbreviation } from '@/lib/supabase/repositories/team'
import { TeamAvatar } from '@/components/team-avatar'
import type {
  Database,
  Sport,
  TeamPrice,
  TeamPriceHistory,
} from '@/lib/supabase/types'

// Static client for generateStaticParams (no cookies)
function createStaticClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

interface TeamPageProps {
  params: Promise<{ sport: string; abbreviation: string }>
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

export async function generateStaticParams() {
  const supabase = createStaticClient()
  const { data: teams } = await supabase
    .from('teams')
    .select('team_abbreviation, sport')

  return (
    teams?.map((team) => ({
      sport: team.sport.toLowerCase(),
      abbreviation: team.team_abbreviation.toLowerCase(),
    })) || []
  )
}

export async function generateMetadata({
  params,
}: TeamPageProps): Promise<Metadata> {
  const { sport, abbreviation } = await params
  const config = sportConfig[sport.toLowerCase()]

  if (!config) {
    return { title: 'Team Not Found' }
  }

  const team = await getTeamByAbbreviation(
    abbreviation.toUpperCase(),
    config.sport
  )

  if (!team) {
    return { title: 'Team Not Found' }
  }

  return {
    title: `${team.full_name} Stock - Trade ${team.team_abbreviation} Shares`,
    description: `Trade ${team.full_name} shares on Sporty Stocks. View current price, ${config.championship} odds, and price history. Buy ${team.team_abbreviation} stock with play money.`,
    alternates: {
      canonical: `https://sportystocks.com/teams/${sport.toLowerCase()}/${abbreviation.toLowerCase()}`,
    },
    openGraph: {
      title: `${team.full_name} Stock | Sporty Stocks`,
      description: `Trade ${team.full_name} shares. Current ${config.championship} odds and price history.`,
      url: `https://sportystocks.com/teams/${sport.toLowerCase()}/${abbreviation.toLowerCase()}`,
      images: [
        {
          url: '/assets/meta-img.png',
          width: 1200,
          height: 630,
          alt: `${team.full_name} - Sports Stock Market`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${team.full_name} Stock | Sporty Stocks`,
      description: `Trade ${team.full_name} shares. Current ${config.championship} odds and price history.`,
      images: ['/assets/meta-img.png'],
    },
  }
}

export default async function TeamPage({ params }: TeamPageProps) {
  const { sport, abbreviation } = await params
  const config = sportConfig[sport.toLowerCase()]

  if (!config) {
    notFound()
  }

  const team = await getTeamByAbbreviation(
    abbreviation.toUpperCase(),
    config.sport
  )

  if (!team) {
    notFound()
  }

  // Get current pricing
  const supabase = await createServerClient()
  const { data: pricingData } = await supabase
    .from('team_prices')
    .select('*')
    .eq('team_id', team.id)
    .single()

  const pricing = pricingData as TeamPrice | null

  // Get 24h ago price for change calculation
  const oneDayAgo = new Date()
  oneDayAgo.setDate(oneDayAgo.getDate() - 1)

  const { data: previousPriceRaw } = await supabase
    .from('team_price_history')
    .select('price')
    .eq('team_id', team.id)
    .lte('timestamp', oneDayAgo.toISOString())
    .order('timestamp', { ascending: false })
    .limit(1)
    .single()

  const previousPriceData = previousPriceRaw as Pick<
    TeamPriceHistory,
    'price'
  > | null

  const currentPrice = pricing?.current_price ?? 0
  const previousPrice = previousPriceData?.price ?? currentPrice
  const priceChange = currentPrice - previousPrice
  const priceChangePercent =
    previousPrice > 0 ? (priceChange / previousPrice) * 100 : 0
  const championshipProbability = pricing?.championship_win_probability ?? 0

  // Structured Data for SEO
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SportsTeam',
        '@id': `https://sportystocks.com/teams/${sport.toLowerCase()}/${abbreviation.toLowerCase()}#team`,
        name: team.full_name,
        sport:
          config.sport === 'NFL'
            ? 'American Football'
            : config.sport === 'NHL'
              ? 'Ice Hockey'
              : 'Basketball',
        memberOf: {
          '@type': 'SportsOrganization',
          name: config.name,
        },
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
            name: 'Teams',
            item: 'https://sportystocks.com/teams',
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: config.name,
            item: `https://sportystocks.com/teams/${sport.toLowerCase()}`,
          },
          {
            '@type': 'ListItem',
            position: 4,
            name: team.full_name,
            item: `https://sportystocks.com/teams/${sport.toLowerCase()}/${abbreviation.toLowerCase()}`,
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

      <div className="container mx-auto max-w-4xl px-4 py-12">
        <div className="mb-6">
          <Button asChild variant="ghost" size="sm">
            <Link href={`/teams/${sport.toLowerCase()}`}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              {config.name} Teams
            </Link>
          </Button>
        </div>

        {/* Team Header */}
        <Card className="mb-8">
          <CardHeader>
            <div className="flex items-center gap-6">
              <TeamAvatar
                ticker={team.team_abbreviation}
                color={team.color}
                size="lg"
                alt={`${team.full_name} logo`}
              />
              <div className="flex-1">
                <CardTitle className="text-3xl">{team.full_name}</CardTitle>
                <p className="text-muted-foreground">
                  {team.team_abbreviation} &bull; {config.name}
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {/* Pricing Info */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-8">
              <div>
                <p className="text-sm text-muted-foreground mb-1">
                  Current Price
                </p>
                <p className="text-3xl font-bold">${currentPrice.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-1">24h Change</p>
                <div
                  className={`flex items-center gap-1 ${
                    priceChange >= 0 ? 'text-green-500' : 'text-red-500'
                  }`}
                >
                  {priceChange >= 0 ? (
                    <TrendingUp className="h-5 w-5" />
                  ) : (
                    <TrendingDown className="h-5 w-5" />
                  )}
                  <span className="text-2xl font-bold">
                    {priceChange >= 0 ? '+' : ''}
                    {priceChangePercent.toFixed(2)}%
                  </span>
                </div>
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-1">
                  {config.championship} Odds
                </p>
                <p className="text-2xl font-bold">
                  {(championshipProbability * 100).toFixed(1)}%
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-1">
                  Payout if Champion
                </p>
                <div className="flex items-center gap-1">
                  <Trophy className="h-5 w-5 text-yellow-500" />
                  <span className="text-2xl font-bold">$100</span>
                </div>
              </div>
            </div>

            {/* Trade CTA */}
            <div className="flex gap-4 flex-wrap">
              <Button asChild size="lg">
                <Link href="/sign-up">
                  Trade {team.team_abbreviation} Shares
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/market">View All Teams</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* How Trading Works */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>How to Trade {team.team_abbreviation} Shares</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-4">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
                1
              </div>
              <div>
                <p className="font-medium">Sign up for free</p>
                <p className="text-sm text-muted-foreground">
                  Get $10,000 in play money instantly. No credit card required.
                </p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
                2
              </div>
              <div>
                <p className="font-medium">
                  Buy {team.team_abbreviation} shares
                </p>
                <p className="text-sm text-muted-foreground">
                  Current price: ${currentPrice.toFixed(2)} per share
                </p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
                3
              </div>
              <div>
                <p className="font-medium">
                  Win if they win the {config.championship}
                </p>
                <p className="text-sm text-muted-foreground">
                  Each share pays out $100 if {team.full_name} wins the
                  championship
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* About the Team */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>About {team.full_name}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              The {team.full_name} are a professional{' '}
              {config.sport === 'NFL'
                ? 'American football'
                : config.sport === 'NHL'
                  ? 'ice hockey'
                  : 'basketball'}{' '}
              team competing in the {config.fullName} ({config.name}). Trade{' '}
              {team.team_abbreviation} shares on Sporty Stocks and win $100 per
              share if they win the {config.championship}.
            </p>
          </CardContent>
        </Card>

        {/* Related Teams */}
        <Card>
          <CardHeader>
            <CardTitle>Other {config.name} Teams</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">
              Explore other {config.name} teams available for trading on Sporty
              Stocks.
            </p>
            <Button asChild variant="outline">
              <Link href={`/teams/${sport.toLowerCase()}`}>
                View All {config.name} Teams
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </>
  )
}

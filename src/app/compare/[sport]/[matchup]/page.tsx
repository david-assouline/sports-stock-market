import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  ArrowLeft,
  TrendingUp,
  TrendingDown,
  Trophy,
  ArrowRightLeft,
} from 'lucide-react'
import type { Metadata } from 'next'
import { createClient } from '@supabase/supabase-js'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { TeamAvatar } from '@/components/team-avatar'
import {
  parseMatchupSlug,
  normalizeMatchupSlug,
  generateAllPairs,
} from '@/lib/utils/comparison'
import type { Database, Sport, Team, TeamPrice } from '@/lib/supabase/types'

function createStaticClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

interface MatchupPageProps {
  params: Promise<{ sport: string; matchup: string }>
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
  const sports = ['NFL', 'NHL', 'NBA'] as const
  const params: { sport: string; matchup: string }[] = []

  for (const sport of sports) {
    const { data: teams } = await supabase
      .from('teams')
      .select('team_abbreviation')
      .eq('sport', sport)
      .order('team_abbreviation')

    if (!teams) continue

    const abbreviations = teams.map((t) => t.team_abbreviation)
    const pairs = generateAllPairs(abbreviations)

    for (const pair of pairs) {
      params.push({
        sport: sport.toLowerCase(),
        matchup: pair.slug,
      })
    }
  }

  return params
}

export async function generateMetadata({
  params,
}: MatchupPageProps): Promise<Metadata> {
  const { sport, matchup } = await params
  const config = sportConfig[sport.toLowerCase()]
  const parsed = parseMatchupSlug(matchup)

  if (!config || !parsed) {
    return { title: 'Comparison Not Found' }
  }

  const supabase = createStaticClient()
  const { data: teams } = await supabase
    .from('teams')
    .select('full_name, team_abbreviation')
    .eq('sport', config.sport)
    .in('team_abbreviation', [parsed.team1, parsed.team2])

  if (!teams || teams.length !== 2) {
    return { title: 'Comparison Not Found' }
  }

  const team1 = teams.find(
    (t) => t.team_abbreviation.toUpperCase() === parsed.team1
  )
  const team2 = teams.find(
    (t) => t.team_abbreviation.toUpperCase() === parsed.team2
  )

  if (!team1 || !team2) {
    return { title: 'Comparison Not Found' }
  }

  const title = `${team1.full_name} vs ${team2.full_name} Stock Comparison`
  const description = `Compare ${team1.full_name} and ${team2.full_name} stock prices, ${config.championship} odds, and investment potential on the sports stock market. Which ${config.name} team is the better buy?`

  return {
    title,
    description,
    alternates: {
      canonical: `https://sportystocks.com/compare/${sport.toLowerCase()}/${matchup}`,
    },
    openGraph: {
      title: `${team1.full_name} vs ${team2.full_name} | Sporty Stocks`,
      description,
      url: `https://sportystocks.com/compare/${sport.toLowerCase()}/${matchup}`,
      images: [
        {
          url: '/assets/meta-img.png',
          width: 1200,
          height: 630,
          alt: `${team1.full_name} vs ${team2.full_name} Stock Comparison`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${team1.full_name} vs ${team2.full_name} | Sporty Stocks`,
      description,
      images: ['/assets/meta-img.png'],
    },
  }
}

export default async function MatchupPage({ params }: MatchupPageProps) {
  const { sport, matchup } = await params
  const config = sportConfig[sport.toLowerCase()]
  const parsed = parseMatchupSlug(matchup)

  if (!config || !parsed) {
    notFound()
  }

  // Redirect non-canonical URLs
  const canonical = normalizeMatchupSlug(parsed.team1, parsed.team2)
  if (matchup !== canonical) {
    redirect(`/compare/${sport.toLowerCase()}/${canonical}`)
  }

  const supabase = await createServerClient()

  // Fetch both teams
  const { data: teamsRaw } = await supabase
    .from('teams')
    .select('*')
    .eq('sport', config.sport)
    .in('team_abbreviation', [parsed.team1, parsed.team2])

  const teamsData = teamsRaw as Team[] | null
  if (!teamsData || teamsData.length !== 2) {
    notFound()
  }

  const team1 = teamsData.find(
    (t) => t.team_abbreviation.toUpperCase() === parsed.team1
  )!
  const team2 = teamsData.find(
    (t) => t.team_abbreviation.toUpperCase() === parsed.team2
  )!

  // Fetch prices for both teams
  const { data: pricesRaw } = await supabase
    .from('team_prices')
    .select('*')
    .in('team_id', [team1.id, team2.id])

  const pricesData = (pricesRaw as TeamPrice[] | null) ?? []
  const priceMap = new Map<string, TeamPrice>()
  for (const p of pricesData) {
    priceMap.set(p.team_id, p)
  }

  const price1 = priceMap.get(team1.id)
  const price2 = priceMap.get(team2.id)

  const currentPrice1 = price1?.current_price ?? 0
  const currentPrice2 = price2?.current_price ?? 0
  const prob1 = price1?.championship_win_probability ?? 0
  const prob2 = price2?.championship_win_probability ?? 0

  // Calculate 24h changes
  const oneDayAgo = new Date()
  oneDayAgo.setDate(oneDayAgo.getDate() - 1)

  const { data: prevPricesRaw } = await supabase
    .from('team_price_history')
    .select('team_id, price')
    .in('team_id', [team1.id, team2.id])
    .lte('timestamp', oneDayAgo.toISOString())
    .order('timestamp', { ascending: false })
    .limit(2)

  const prevPrices = prevPricesRaw as Array<{
    team_id: string
    price: number
  }> | null
  const prevPrice1 =
    prevPrices?.find((p) => p.team_id === team1.id)?.price ?? currentPrice1
  const prevPrice2 =
    prevPrices?.find((p) => p.team_id === team2.id)?.price ?? currentPrice2

  const change1 = currentPrice1 - prevPrice1
  const changePct1 = prevPrice1 > 0 ? (change1 / prevPrice1) * 100 : 0
  const change2 = currentPrice2 - prevPrice2
  const changePct2 = prevPrice2 > 0 ? (change2 / prevPrice2) * 100 : 0

  // Implied ROI
  const roi1 = currentPrice1 > 0 ? (100 / currentPrice1 - 1) * 100 : 0
  const roi2 = currentPrice2 > 0 ? (100 / currentPrice2 - 1) * 100 : 0

  // Determine value pick
  const valuePick = roi1 > roi2 ? team1 : roi2 > roi1 ? team2 : null

  // Generate related matchups (3 for each team)
  const { data: allTeamsRaw } = await supabase
    .from('teams')
    .select('team_abbreviation, full_name')
    .eq('sport', config.sport)
    .order('full_name')

  const allTeams =
    (allTeamsRaw as Array<{
      team_abbreviation: string
      full_name: string
    }> | null) ?? []

  const otherTeams = allTeams.filter(
    (t) =>
      t.team_abbreviation !== team1.team_abbreviation &&
      t.team_abbreviation !== team2.team_abbreviation
  )

  const relatedMatchups1 = otherTeams.slice(0, 3).map((t) => ({
    name: `${team1.team_abbreviation} vs ${t.team_abbreviation}`,
    fullName: `${team1.full_name} vs ${t.full_name}`,
    slug: normalizeMatchupSlug(team1.team_abbreviation, t.team_abbreviation),
  }))

  const relatedMatchups2 = otherTeams.slice(3, 6).map((t) => ({
    name: `${team2.team_abbreviation} vs ${t.team_abbreviation}`,
    fullName: `${team2.full_name} vs ${t.full_name}`,
    slug: normalizeMatchupSlug(team2.team_abbreviation, t.team_abbreviation),
  }))

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        name: `${team1.full_name} vs ${team2.full_name} Stock Comparison`,
        description: `Compare ${team1.full_name} and ${team2.full_name} stock prices and championship odds`,
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: [
            {
              '@type': 'SportsTeam',
              name: team1.full_name,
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
              '@type': 'SportsTeam',
              name: team2.full_name,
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
          ],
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
            name: 'Compare',
            item: 'https://sportystocks.com/compare',
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: config.name,
            item: `https://sportystocks.com/compare/${sport.toLowerCase()}`,
          },
          {
            '@type': 'ListItem',
            position: 4,
            name: `${team1.team_abbreviation} vs ${team2.team_abbreviation}`,
            item: `https://sportystocks.com/compare/${sport.toLowerCase()}/${matchup}`,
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
            <Link href={`/compare/${sport.toLowerCase()}`}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              {config.name} Comparisons
            </Link>
          </Button>
        </div>

        {/* Header */}
        <div className="mb-8 text-center">
          <div className="flex items-center justify-center gap-4 mb-4">
            <TeamAvatar
              ticker={team1.team_abbreviation}
              color={team1.color}
              size="lg"
              alt={team1.full_name}
            />
            <div className="flex items-center gap-2 text-muted-foreground">
              <ArrowRightLeft className="h-6 w-6" />
              <span className="text-lg font-medium">vs</span>
            </div>
            <TeamAvatar
              ticker={team2.team_abbreviation}
              color={team2.color}
              size="lg"
              alt={team2.full_name}
            />
          </div>
          <h1 className="text-2xl md:text-3xl font-bold">
            {team1.full_name} vs {team2.full_name}
          </h1>
          <p className="text-muted-foreground mt-2">
            {config.name} Stock Comparison &bull; {config.championship} Odds
          </p>
        </div>

        {/* Side-by-Side Stats */}
        <div className="grid grid-cols-2 gap-4 mb-8">
          {/* Team 1 */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-3">
                <TeamAvatar
                  ticker={team1.team_abbreviation}
                  color={team1.color}
                  size="md"
                  alt={team1.full_name}
                />
                <div>
                  <CardTitle className="text-lg">{team1.full_name}</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {team1.team_abbreviation}
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground">Current Price</p>
                <p className="text-2xl font-bold">
                  ${currentPrice1.toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">24h Change</p>
                <div
                  className={`flex items-center gap-1 ${change1 >= 0 ? 'text-green-500' : 'text-red-500'}`}
                >
                  {change1 >= 0 ? (
                    <TrendingUp className="h-4 w-4" />
                  ) : (
                    <TrendingDown className="h-4 w-4" />
                  )}
                  <span className="text-lg font-bold">
                    {change1 >= 0 ? '+' : ''}
                    {changePct1.toFixed(2)}%
                  </span>
                </div>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">
                  {config.championship} Odds
                </p>
                <p className="text-lg font-bold">{(prob1 * 100).toFixed(1)}%</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Implied ROI</p>
                <p className="text-lg font-bold">{roi1.toFixed(0)}%</p>
              </div>
              <Button asChild variant="outline" size="sm" className="w-full">
                <Link
                  href={`/teams/${sport.toLowerCase()}/${team1.team_abbreviation.toLowerCase()}`}
                >
                  View {team1.team_abbreviation} Details
                </Link>
              </Button>
            </CardContent>
          </Card>

          {/* Team 2 */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-3">
                <TeamAvatar
                  ticker={team2.team_abbreviation}
                  color={team2.color}
                  size="md"
                  alt={team2.full_name}
                />
                <div>
                  <CardTitle className="text-lg">{team2.full_name}</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {team2.team_abbreviation}
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground">Current Price</p>
                <p className="text-2xl font-bold">
                  ${currentPrice2.toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">24h Change</p>
                <div
                  className={`flex items-center gap-1 ${change2 >= 0 ? 'text-green-500' : 'text-red-500'}`}
                >
                  {change2 >= 0 ? (
                    <TrendingUp className="h-4 w-4" />
                  ) : (
                    <TrendingDown className="h-4 w-4" />
                  )}
                  <span className="text-lg font-bold">
                    {change2 >= 0 ? '+' : ''}
                    {changePct2.toFixed(2)}%
                  </span>
                </div>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">
                  {config.championship} Odds
                </p>
                <p className="text-lg font-bold">{(prob2 * 100).toFixed(1)}%</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Implied ROI</p>
                <p className="text-lg font-bold">{roi2.toFixed(0)}%</p>
              </div>
              <Button asChild variant="outline" size="sm" className="w-full">
                <Link
                  href={`/teams/${sport.toLowerCase()}/${team2.team_abbreviation.toLowerCase()}`}
                >
                  View {team2.team_abbreviation} Details
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Investment Analysis */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Investment Analysis</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground">
              At ${currentPrice1.toFixed(2)} per share, {team1.full_name} is
              priced {currentPrice1 > currentPrice2 ? 'higher' : 'lower'} than{' '}
              {team2.full_name} at ${currentPrice2.toFixed(2)}, reflecting their{' '}
              {prob1 > prob2 ? 'stronger' : 'weaker'} {config.championship}{' '}
              probability of {(prob1 * 100).toFixed(1)}% compared to{' '}
              {(prob2 * 100).toFixed(1)}%.
            </p>
            <p className="text-muted-foreground">
              {team1.full_name} offers an implied return of {roi1.toFixed(0)}%
              if they win the {config.championship}, while {team2.full_name}{' '}
              offers {roi2.toFixed(0)}%.{' '}
              {valuePick
                ? `Based on implied ROI, ${valuePick.full_name} currently represents the better value opportunity.`
                : 'Both teams offer similar value at current prices.'}
            </p>
            {Math.abs(changePct1) > 1 || Math.abs(changePct2) > 1 ? (
              <p className="text-muted-foreground">
                In the last 24 hours, {team1.team_abbreviation}{' '}
                {change1 >= 0 ? 'gained' : 'lost'}{' '}
                {Math.abs(changePct1).toFixed(2)}% while{' '}
                {team2.team_abbreviation} {change2 >= 0 ? 'gained' : 'lost'}{' '}
                {Math.abs(changePct2).toFixed(2)}%.
              </p>
            ) : null}
          </CardContent>
        </Card>

        {/* Championship Payout */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-yellow-500" />
              {config.championship} Payout
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">
              If either team wins the {config.championship}, each share pays out
              $100 in play money. Here is the potential return for each team:
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-lg border p-4">
                <p className="font-semibold mb-1">{team1.team_abbreviation}</p>
                <p className="text-sm text-muted-foreground">
                  Buy at ${currentPrice1.toFixed(2)} → Win $100
                </p>
                <p className="text-lg font-bold text-green-500">
                  +{roi1.toFixed(0)}% return
                </p>
              </div>
              <div className="rounded-lg border p-4">
                <p className="font-semibold mb-1">{team2.team_abbreviation}</p>
                <p className="text-sm text-muted-foreground">
                  Buy at ${currentPrice2.toFixed(2)} → Win $100
                </p>
                <p className="text-lg font-bold text-green-500">
                  +{roi2.toFixed(0)}% return
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Trade CTA */}
        <Card className="mb-8 text-center p-6">
          <h2 className="text-xl font-bold mb-2">
            Trade {team1.team_abbreviation} or {team2.team_abbreviation} Shares
          </h2>
          <p className="text-muted-foreground mb-4">
            Sign up for free and start trading with $10,000 in play money.
          </p>
          <div className="flex gap-4 justify-center flex-wrap">
            <Button asChild size="lg">
              <Link href="/sign-up">Start Trading Free</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/market">View Full Market</Link>
            </Button>
          </div>
        </Card>

        {/* Related Matchups */}
        <Card>
          <CardHeader>
            <CardTitle>More {config.name} Comparisons</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[...relatedMatchups1, ...relatedMatchups2].map((m) => (
                <Link
                  key={m.slug}
                  href={`/compare/${sport.toLowerCase()}/${m.slug}`}
                  className="flex items-center gap-2 rounded-lg border p-3 text-sm hover:bg-muted/50 transition-colors"
                >
                  <ArrowRightLeft className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="font-medium">{m.fullName}</span>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  )
}

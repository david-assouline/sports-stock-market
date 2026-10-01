import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft, Trophy, ArrowRightLeft } from 'lucide-react'
import type { Metadata } from 'next'
import { createClient } from '@supabase/supabase-js'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { TeamAvatar } from '@/components/team-avatar'
import { Coins } from '@/components/coin'
import { LandingFooter } from '@/components/landing-footer'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { SiteHeader } from '@/components/marketing/site-header'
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
  const description = `Compare ${team1.full_name} and ${team2.full_name} share prices and ${config.championship} odds on the sports stock market. Which ${config.name} team are you backing?`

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

const EYEBROW = 'font-mono text-xs uppercase tracking-[0.12em] text-text-3'

function TeamStatCard({
  team,
  sport,
  championship,
  price,
  changePct,
  prob,
  roi,
}: {
  team: Team
  sport: string
  championship: string
  price: number
  changePct: number
  prob: number
  roi: number
}) {
  const changeClass =
    changePct > 0
      ? 'bg-gain-soft text-gain'
      : changePct < 0
        ? 'bg-loss-soft text-loss'
        : 'bg-background text-text-2'
  return (
    <div className="flex flex-col gap-4 rounded-xl bg-surface p-5">
      <div className="flex items-center gap-3">
        <TeamAvatar
          ticker={team.team_abbreviation}
          color={team.color}
          size="md"
          alt={team.full_name}
        />
        <div className="min-w-0">
          <h2 className="text-lg font-extrabold leading-tight tracking-[-0.03em]">
            {team.full_name}
          </h2>
          <p className="font-mono text-xs text-text-3">
            {team.team_abbreviation}
          </p>
        </div>
      </div>
      <div>
        <p className={EYEBROW}>Current price</p>
        <p className="mt-1 text-2xl font-extrabold">
          <Coins value={price} decimals={2} />
        </p>
      </div>
      <div>
        <p className={EYEBROW}>24h change</p>
        <span
          className={`mt-1 inline-flex rounded-sm px-2 py-0.5 font-mono text-sm font-semibold ${changeClass}`}
        >
          {changePct > 0 ? '+' : changePct < 0 ? '−' : ''}
          {Math.abs(changePct).toFixed(2)}%
        </span>
      </div>
      <div>
        <p className={EYEBROW}>{championship} odds</p>
        <p className="mt-1 text-lg font-extrabold">
          {(prob * 100).toFixed(1)}%
        </p>
      </div>
      <div>
        <p className={EYEBROW}>Return if champion</p>
        <p className="mt-1 text-lg font-extrabold">{roi.toFixed(0)}%</p>
      </div>
      <Link
        href={`/teams/${sport}/${team.team_abbreviation.toLowerCase()}`}
        className="mt-auto inline-flex h-11 w-full items-center justify-center rounded-lg bg-background px-4 text-sm font-semibold hover:bg-border"
      >
        View {team.team_abbreviation}
      </Link>
    </div>
  )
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

  // Potential return if the team wins (a title pays 100 SC per share)
  const roi1 = currentPrice1 > 0 ? (100 / currentPrice1 - 1) * 100 : 0
  const roi2 = currentPrice2 > 0 ? (100 / currentPrice2 - 1) * 100 : 0

  // The long shot pays back more per coin
  const longShot = roi1 > roi2 ? team1 : roi2 > roi1 ? team2 : null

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

      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl px-6 py-12">
        <div className="mb-6">
          <Link
            href={`/compare/${sport.toLowerCase()}`}
            className="-ml-3 inline-flex h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-text-2 hover:bg-surface hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {config.name} Comparisons
          </Link>
        </div>

        {/* Header */}
        <div className="mb-8 text-center">
          <div className="mb-4 flex items-center justify-center gap-4">
            <TeamAvatar
              ticker={team1.team_abbreviation}
              color={team1.color}
              size="lg"
              alt={team1.full_name}
            />
            <span className="text-lg font-semibold text-text-3">vs</span>
            <TeamAvatar
              ticker={team2.team_abbreviation}
              color={team2.color}
              size="lg"
              alt={team2.full_name}
            />
          </div>
          <p className="mb-3 font-mono text-xs uppercase tracking-[0.12em] text-text-3">
            {config.name} &bull; {config.championship} odds
          </p>
          <h1 className="text-3xl font-extrabold tracking-[-0.045em] md:text-4xl">
            {team1.full_name} vs {team2.full_name}
          </h1>
        </div>

        {/* Side-by-Side Stats */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TeamStatCard
            team={team1}
            sport={sport.toLowerCase()}
            championship={config.championship}
            price={currentPrice1}
            changePct={changePct1}
            prob={prob1}
            roi={roi1}
          />
          <TeamStatCard
            team={team2}
            sport={sport.toLowerCase()}
            championship={config.championship}
            price={currentPrice2}
            changePct={changePct2}
            prob={prob2}
            roi={roi2}
          />
        </div>

        {/* The matchup */}
        <section className="mb-8 space-y-4 rounded-xl bg-surface p-6">
          <h2 className="text-2xl font-extrabold tracking-[-0.045em]">
            How They Stack Up
          </h2>
          <p className="text-text-2">
            At <Coins value={currentPrice1} decimals={2} /> a share,{' '}
            {team1.full_name} cost{' '}
            {currentPrice1 > currentPrice2 ? 'more' : 'less'} than{' '}
            {team2.full_name} at <Coins value={currentPrice2} decimals={2} />,
            matching their {prob1 > prob2 ? 'stronger' : 'weaker'}{' '}
            {config.championship} odds: {(prob1 * 100).toFixed(1)}% against{' '}
            {(prob2 * 100).toFixed(1)}%.
          </p>
          <p className="text-text-2">
            A {team1.team_abbreviation} share returns {roi1.toFixed(0)}% if they
            win the {config.championship}. A {team2.team_abbreviation} share
            returns {roi2.toFixed(0)}%.{' '}
            {longShot
              ? `${longShot.full_name} are the long shot here: less likely to win, bigger payback if they do.`
              : 'Both teams pay back about the same at current prices.'}
          </p>
          {Math.abs(changePct1) > 1 || Math.abs(changePct2) > 1 ? (
            <p className="text-text-2">
              In the last 24 hours, {team1.team_abbreviation}{' '}
              {change1 >= 0 ? 'gained' : 'lost'}{' '}
              {Math.abs(changePct1).toFixed(2)}% while {team2.team_abbreviation}{' '}
              {change2 >= 0 ? 'gained' : 'lost'}{' '}
              {Math.abs(changePct2).toFixed(2)}%.
            </p>
          ) : null}
        </section>

        {/* Championship Payout */}
        <section className="mb-8 rounded-xl bg-surface p-6">
          <h2 className="mb-2 flex items-center gap-2 text-2xl font-extrabold tracking-[-0.045em]">
            <Trophy className="size-5 text-text-3" aria-hidden="true" />
            {config.championship} Payout
          </h2>
          <p className="mb-4 text-text-2">
            Whichever team wins the {config.championship}, each of its shares
            pays <Coins value={100} />. Here is what that means at today&apos;s
            prices:
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              { team: team1, price: currentPrice1, roi: roi1 },
              { team: team2, price: currentPrice2, roi: roi2 },
            ].map(({ team, price, roi }) => (
              <div key={team.id} className="rounded-md bg-background p-4">
                <p className="mb-1 font-mono text-sm font-semibold">
                  {team.team_abbreviation}
                </p>
                <p className="text-sm text-text-2">
                  Buy at <Coins value={price} decimals={2} />, collect{' '}
                  <Coins value={100} />
                </p>
                <p className="mt-1 text-lg font-extrabold">
                  {roi.toFixed(0)}% return
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Get the app */}
        <section className="dark mb-8 rounded-xl bg-background p-8 text-center text-foreground">
          <h2 className="mb-3 text-3xl font-extrabold tracking-[-0.045em]">
            {team1.team_abbreviation} or {team2.team_abbreviation}? Pick a side.
          </h2>
          <p className="mb-6 text-text-2">
            Start with 1,000 Sporty Coins in the app. Free play money, no cash
            value.
          </p>
          <GetAppButtons inverted className="justify-center" />
        </section>

        {/* Related Matchups */}
        <section className="rounded-xl bg-surface p-6">
          <h2 className="mb-4 text-2xl font-extrabold tracking-[-0.045em]">
            More {config.name} Comparisons
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[...relatedMatchups1, ...relatedMatchups2].map((m) => (
              <Link
                key={m.slug}
                href={`/compare/${sport.toLowerCase()}/${m.slug}`}
                className="flex min-h-11 items-center gap-2 rounded-md bg-background p-3 text-sm transition-colors hover:bg-border"
              >
                <ArrowRightLeft
                  className="size-4 shrink-0 text-text-3"
                  aria-hidden="true"
                />
                <span className="font-semibold">{m.fullName}</span>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <LandingFooter />
    </>
  )
}

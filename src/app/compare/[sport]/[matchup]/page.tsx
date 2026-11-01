import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import { createClient } from '@supabase/supabase-js'
import { TeamAvatar } from '@/components/team-avatar'
import { Coins } from '@/components/coin'
import { LandingFooter } from '@/components/landing-footer'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { SiteHeader } from '@/components/marketing/site-header'
import { getDivisionPairs } from '@/lib/services/website-data'
import { parseMatchupSlug, normalizeMatchupSlug } from '@/lib/utils/comparison'
import type { Database, Team, TeamPrice } from '@/lib/supabase/types'
import { formatOdds, returnIfChampion, sportTag } from '../../../teams/sports'
import { getCompareSport } from '../../sports'

function createStaticClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

interface MatchupPageProps {
  params: Promise<{ sport: string; matchup: string }>
}

// Prices move a few times a day. Pages are cached and refreshed at most every
// 15 minutes. The ~1,300 matchups render on first visit rather than at build.
export const revalidate = 900

export function generateStaticParams() {
  return []
}

export async function generateMetadata({
  params,
}: MatchupPageProps): Promise<Metadata> {
  const { sport, matchup } = await params
  const page = getCompareSport(sport)
  const parsed = parseMatchupSlug(matchup)

  if (!page || !parsed) {
    return { title: 'Comparison Not Found' }
  }

  const supabase = createStaticClient()
  const { data: teams } = await supabase
    .from('teams')
    .select('full_name, team_abbreviation')
    .eq('sport', page.sport)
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
  const description = `Compare ${team1.full_name} and ${team2.full_name} share prices and championship odds on the sports stock market. Which team are you backing?`

  // Both orders of a pair render this page, so both name the same canonical.
  const canonical = normalizeMatchupSlug(parsed.team1, parsed.team2)
  // Only division rivals are indexed; other pairs stay reachable.
  const division = (await getDivisionPairs(page.sport)).get(canonical)

  return {
    title,
    description,
    ...(division ? {} : { robots: { index: false, follow: true } }),
    alternates: {
      canonical: `https://sportystocks.com/compare/${page.slug}/${canonical}`,
    },
    openGraph: {
      title: `${team1.full_name} vs ${team2.full_name} | Sporty Stocks`,
      description,
      url: `https://sportystocks.com/compare/${page.slug}/${canonical}`,
      // The image comes from opengraph-image.tsx: both crests and prices.
    },
    twitter: {
      card: 'summary_large_image',
      title: `${team1.full_name} vs ${team2.full_name} | Sporty Stocks`,
      description,
    },
  }
}

function TeamStatCard({
  team,
  sportSlug,
  price,
  changePct,
  prob,
  roi,
}: {
  team: Team
  sportSlug: string
  price: number
  changePct: number
  prob: number
  roi: number
}) {
  const changeClass =
    changePct > 0 ? 'text-gain' : changePct < 0 ? 'text-loss' : 'text-text-2'
  const stats = [
    { label: 'Championship odds', value: formatOdds(prob) },
    { label: 'Return if champion', value: `${roi.toFixed(0)}%` },
  ]
  return (
    <Link
      href={`/teams/${sportSlug}/${team.team_abbreviation.toLowerCase()}`}
      className="flex flex-col gap-5 rounded-xl bg-surface p-5 transition-colors hover:bg-border"
    >
      <div className="flex items-center gap-3">
        <TeamAvatar
          ticker={team.team_abbreviation}
          color={team.color}
          secondary={team.secondary_color}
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
        <p className="text-3xl font-extrabold tracking-[-0.045em]">
          <Coins value={price} decimals={2} />
        </p>
        <p className={`mt-1 text-sm font-semibold ${changeClass}`}>
          {changePct > 0 ? '+' : changePct < 0 ? '−' : ''}
          {Math.abs(changePct).toFixed(2)}%{' '}
          <span className="font-normal text-text-2">past 24h</span>
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-4">
        {stats.map(({ label, value }) => (
          <div key={label}>
            <dt className="text-sm text-text-2">{label}</dt>
            <dd className="mt-1 text-lg font-extrabold">{value}</dd>
          </div>
        ))}
      </dl>
    </Link>
  )
}

export default async function MatchupPage({ params }: MatchupPageProps) {
  const { sport, matchup } = await params
  const page = getCompareSport(sport)
  const parsed = parseMatchupSlug(matchup)

  if (!page || !parsed) {
    notFound()
  }

  // Redirect non-canonical URLs
  const canonical = normalizeMatchupSlug(parsed.team1, parsed.team2)
  if (matchup !== canonical) {
    permanentRedirect(`/compare/${page.slug}/${canonical}`)
  }

  const supabase = createStaticClient()

  // Fetch both teams
  const { data: teamsRaw } = await supabase
    .from('teams')
    .select('*')
    .eq('sport', page.sport)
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

  // Potential return if the team wins it all
  const roi1 = returnIfChampion(currentPrice1)
  const roi2 = returnIfChampion(currentPrice2)

  // The long shot pays back more per coin
  const longShot = roi1 > roi2 ? team1 : roi2 > roi1 ? team2 : null

  // Generate related matchups (3 for each team)
  const { data: allTeamsRaw } = await supabase
    .from('teams')
    .select('team_abbreviation, full_name')
    .eq('sport', page.sport)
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

  // Related matchups are each team's division rivals: the indexed pages.
  const divisionPairs = await getDivisionPairs(page.sport)
  const division = divisionPairs.get(canonical) ?? null
  const rivals = (team: Team) =>
    otherTeams
      .filter((t) =>
        divisionPairs.has(
          normalizeMatchupSlug(team.team_abbreviation, t.team_abbreviation)
        )
      )
      .map((t) => ({
        fullName: `${team.full_name} vs ${t.full_name}`,
        slug: normalizeMatchupSlug(team.team_abbreviation, t.team_abbreviation),
      }))
  const relatedMatchups1 = rivals(team1).slice(0, 4)
  const relatedMatchups2 = rivals(team2).slice(0, 4)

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
              sport: page.schemaSport,
            },
            {
              '@type': 'SportsTeam',
              name: team2.full_name,
              sport: page.schemaSport,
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
            name: page.label,
            item: `https://sportystocks.com/compare/${page.slug}`,
          },
          {
            '@type': 'ListItem',
            position: 4,
            name: `${team1.team_abbreviation} vs ${team2.team_abbreviation}`,
            item: `https://sportystocks.com/compare/${page.slug}/${matchup}`,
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
          href={`/compare/${page.slug}`}
          className="-ml-3 mb-6 inline-flex h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-text-2 hover:bg-surface hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {sportTag(page)} matchups
        </Link>

        <h1
          className={`${division ? 'mb-2' : 'mb-8'} text-3xl font-extrabold tracking-[-0.045em] md:text-4xl`}
        >
          {team1.full_name} vs {team2.full_name}
        </h1>
        {division ? (
          <p className="mb-8 text-text-2">
            Division rivals in the {division} division. They play each other
            more than anyone, so every head-to-head game moves both stocks.
          </p>
        ) : null}

        {/* Side-by-side stats */}
        <div className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TeamStatCard
            team={team1}
            sportSlug={page.slug}
            price={currentPrice1}
            changePct={changePct1}
            prob={prob1}
            roi={roi1}
          />
          <TeamStatCard
            team={team2}
            sportSlug={page.slug}
            price={currentPrice2}
            changePct={changePct2}
            prob={prob2}
            roi={roi2}
          />
        </div>

        {/* The matchup */}
        <section className="mb-12 space-y-4">
          <h2 className="text-2xl font-extrabold tracking-[-0.045em]">
            How they stack up
          </h2>
          <p className="text-text-2">
            At <Coins value={currentPrice1} decimals={2} /> a share,{' '}
            {team1.full_name} cost{' '}
            {currentPrice1 > currentPrice2 ? 'more' : 'less'} than{' '}
            {team2.full_name} at <Coins value={currentPrice2} decimals={2} />,
            matching their {prob1 > prob2 ? 'stronger' : 'weaker'} championship
            odds: {formatOdds(prob1)} against {formatOdds(prob2)}.
          </p>
          <p className="text-text-2">
            Every share pays <Coins value={100} /> if its team wins it all. A{' '}
            {team1.team_abbreviation} share returns {roi1.toFixed(0)}% if they
            do, a {team2.team_abbreviation} share {roi2.toFixed(0)}%.{' '}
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

        {/* Related matchups */}
        {relatedMatchups1.length + relatedMatchups2.length > 0 ? (
          <section className="mb-12">
            <h2 className="mb-4 text-xl font-extrabold tracking-[-0.045em]">
              Division rivals
            </h2>
            <ul className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
              {[...relatedMatchups1, ...relatedMatchups2].map((m) => (
                <li key={m.slug} className="border-b border-border">
                  <Link
                    href={`/compare/${page.slug}/${m.slug}`}
                    className="flex min-h-12 items-center text-sm font-semibold hover:text-text-2"
                  >
                    {m.fullName}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="border-t border-border pt-10 text-center">
          <h2 className="mb-3 text-3xl font-extrabold tracking-[-0.045em]">
            {team1.team_abbreviation} or {team2.team_abbreviation}? Pick a side.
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

import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { TeamAvatar } from '@/components/team-avatar'
import { Coins } from '@/components/coin'
import { ELIMINATED_LOCK_REASON } from '@/lib/services/lock-reasons'
import type { Sport } from '@/lib/supabase/types'
import {
  getPublicPricesAt,
  getPublicTeamPrices,
  getPublicTeams,
} from '@/lib/services/website-data'
import { formatOdds } from '../../teams/sports'
import {
  rankOdds,
  weeklyChange,
  weeklyMovers,
  type OddsRow,
} from '../odds-ranking'
import { ODDS_SPORTS, getOddsSport } from '../sports'

interface OddsPageProps {
  params: Promise<{ sport: string }>
}

// Cached and refreshed every 15 minutes, like the team pages. Only sports in
// season have a page; any other slug is a 404.
export const revalidate = 900
export const dynamicParams = false

export function generateStaticParams() {
  return ODDS_SPORTS.map(({ noun }) => ({ sport: noun }))
}

export async function generateMetadata({
  params,
}: OddsPageProps): Promise<Metadata> {
  const { sport } = await params
  const page = getOddsSport(sport)
  if (!page) return { title: 'Sport Not Found' }

  const title = `${page.label} Championship Odds Today`
  const description = `Every ${page.noun} team ranked by its chance to win the championship, with this week's biggest risers and fallers. Updated several times a day.`
  const url = `https://sportystocks.com/odds/${page.noun}`
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title: `${title} | Sporty Stocks`, description, url },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | Sporty Stocks`,
      description,
    },
  }
}

/** Current odds and the odds a week ago for every team in a sport. */
async function loadOdds(sport: Sport) {
  const teams = await getPublicTeams(sport)
  const ids = teams.map((t) => t.id)
  const weekAgo = new Date(Date.now() - 7 * 86_400_000)
  const [prices, then] = await Promise.all([
    getPublicTeamPrices(ids),
    getPublicPricesAt(ids, weekAgo),
  ])
  const priceByTeam = new Map(prices.map((p) => [p.team_id, p]))

  const rows: OddsRow[] = teams.flatMap((team) => {
    const price = priceByTeam.get(team.id)
    if (!price) return []
    return [
      {
        id: team.id,
        name: team.full_name,
        abbreviation: team.team_abbreviation,
        color: team.color,
        secondaryColor: team.secondary_color,
        price: price.current_price,
        probability: price.championship_win_probability,
        weekAgoProbability:
          then.get(team.id)?.championship_win_probability ?? null,
        out:
          price.current_price <= 0 ||
          (team.is_locked && team.lock_reason === ELIMINATED_LOCK_REASON),
      },
    ]
  })
  return { rows, prices }
}

function pointChange(change: number | null) {
  if (change === null || Math.abs(change) < 0.05)
    return <span className="text-text-3">No change</span>
  return (
    <span className={change > 0 ? 'text-gain' : 'text-loss'}>
      {change > 0 ? '+' : '−'}
      {Math.abs(change).toFixed(1)} pts
    </span>
  )
}

export default async function OddsPage({ params }: OddsPageProps) {
  const { sport } = await params
  const page = getOddsSport(sport)
  if (!page) notFound()

  const { rows, prices } = await loadOdds(page.sport)
  const { inRace, out } = rankOdds(rows)
  const { risers, fallers } = weeklyMovers(rows)
  const updated = prices.reduce<string | null>(
    (max, p) => (!max || p.last_updated > max ? p.last_updated : max),
    null
  )
  const teamHref = (row: OddsRow) =>
    `/teams/${page.slug}/${row.abbreviation.toLowerCase()}`

  const jsonLd = {
    '@context': 'https://schema.org',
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
        name: `${page.label} championship odds`,
        item: `https://sportystocks.com/odds/${page.noun}`,
      },
    ],
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="mx-auto w-full max-w-3xl px-6 py-12">
        <h1 className="mb-2 text-4xl font-extrabold tracking-[-0.045em]">
          {page.label} championship odds
        </h1>
        <p className="mb-8 text-text-2">
          Every {page.noun} team ranked by its chance to win the championship.
          {updated ? (
            <>
              {' '}
              Updated{' '}
              {new Date(updated).toLocaleString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
                timeZone: 'America/Toronto',
                timeZoneName: 'short',
              })}
              .
            </>
          ) : null}
        </p>

        {risers.length > 0 || fallers.length > 0 ? (
          <section className="mb-10 grid gap-4 sm:grid-cols-2">
            {[
              { title: 'Rising this week', movers: risers },
              { title: 'Falling this week', movers: fallers },
            ].map(({ title, movers }) => (
              <div key={title} className="rounded-xl bg-surface p-5">
                <h2 className="mb-3 font-bold">{title}</h2>
                {movers.length === 0 ? (
                  <p className="text-sm text-text-3">Nobody this week.</p>
                ) : (
                  <ul className="space-y-2">
                    {movers.map(({ row, change }) => (
                      <li key={row.id}>
                        <Link
                          href={teamHref(row)}
                          className="flex items-center justify-between gap-3 text-sm hover:underline"
                        >
                          <span className="truncate font-semibold">
                            {row.name}
                          </span>
                          <span className="shrink-0 tabular-nums">
                            {pointChange(change)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </section>
        ) : null}

        <ol className="mb-10 divide-y divide-border border-y border-border">
          {inRace.map((row, index) => (
            <li key={row.id}>
              <Link
                href={teamHref(row)}
                className="-mx-3 flex min-h-16 items-center gap-4 rounded-lg px-3 py-3 transition-colors hover:bg-surface"
              >
                <span className="w-6 shrink-0 text-right text-sm font-semibold tabular-nums text-text-3">
                  {index + 1}
                </span>
                <TeamAvatar
                  ticker={row.abbreviation}
                  color={row.color}
                  secondary={row.secondaryColor}
                  size="sm"
                  alt={`${row.name} logo`}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{row.name}</p>
                  <p className="text-xs tabular-nums text-text-2">
                    <Coins value={row.price} decimals={2} /> a share
                  </p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="font-extrabold">
                    {formatOdds(row.probability)}
                  </p>
                  <p className="text-xs">{pointChange(weeklyChange(row))}</p>
                </div>
              </Link>
            </li>
          ))}
        </ol>

        {out.length > 0 ? (
          <section className="mb-10">
            <h2 className="mb-2 font-bold">Out of the race</h2>
            <p className="text-sm text-text-2">
              {out.map((row) => row.name).join(', ')}.
            </p>
          </section>
        ) : null}

        <section className="mb-12 space-y-3 text-text-2">
          <h2 className="text-xl font-extrabold tracking-[-0.03em] text-foreground">
            How these odds work
          </h2>
          <p>
            Each percentage is a team&apos;s chance to win this season&apos;s{' '}
            {page.noun} championship, refreshed several times a day. The change
            under it is how far those odds moved in the last seven days, in
            percentage points.
          </p>
          <p>
            On Sporty Stocks a team&apos;s share price follows these odds, and
            every share pays 100 Sporty Coins if the team wins it all.{' '}
            <Link
              href={`/teams/${page.slug}`}
              className="font-semibold text-foreground underline"
            >
              See every {page.noun} team&apos;s stock
            </Link>
            .{' '}
            <Link
              href="/movers"
              className="font-semibold text-foreground underline"
            >
              See today&apos;s biggest movers
            </Link>
            .
          </p>
        </section>

        <section className="text-center">
          <h2 className="mb-3 text-3xl font-extrabold tracking-[-0.045em]">
            Think the odds are wrong?
          </h2>
          <p className="mb-6 text-text-2">
            Back your {page.noun} team in the app with 1,000 Sporty Coins.
          </p>
          <GetAppButtons className="justify-center" />
        </section>
      </div>
    </>
  )
}

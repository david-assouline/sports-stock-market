import Link from 'next/link'
import type { Metadata } from 'next'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { TeamAvatar } from '@/components/team-avatar'
import { Coins } from '@/components/coin'
import {
  getPublicPricesAt,
  getPublicTeamPrices,
  getPublicTeams,
  getRecentGames,
} from '@/lib/services/website-data'
import { ODDS_SPORTS } from '../odds/sports'
import { dailyMovers, gameLine, type MoverRow, type RecentGame } from './movers'

// Cached and refreshed every 15 minutes, like the odds pages.
export const revalidate = 900

const title = 'Biggest Team Stock Movers Today'
const description =
  'The teams whose share prices rose and fell most in the last 24 hours, and the game behind each move. Updated several times a day.'

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: 'https://sportystocks.com/movers' },
  openGraph: {
    title: `${title} | Sporty Stocks`,
    description,
    url: 'https://sportystocks.com/movers',
  },
  twitter: {
    card: 'summary_large_image',
    title: `${title} | Sporty Stocks`,
    description,
  },
}

/** Every in-season team's price now and a day ago, plus the day's games. */
async function loadMovers() {
  const pages = ODDS_SPORTS
  const teams = (
    await Promise.all(pages.map((p) => getPublicTeams(p.sport)))
  ).flat()
  const ids = teams.map((t) => t.id)
  const now = Date.now()
  const [prices, then, games] = await Promise.all([
    getPublicTeamPrices(ids),
    getPublicPricesAt(ids, new Date(now - 86_400_000)),
    // A day and a half back, so last night's late games are included.
    getRecentGames(new Date(now - 36 * 3_600_000)),
  ])
  const priceByTeam = new Map(prices.map((p) => [p.team_id, p]))

  const rows: MoverRow[] = teams.flatMap((team) => {
    const price = priceByTeam.get(team.id)
    const page = pages.find((p) => p.sport === team.sport)
    if (!price || !page) return []
    return [
      {
        id: team.id,
        name: team.full_name,
        abbreviation: team.team_abbreviation,
        color: team.color,
        secondaryColor: team.secondary_color,
        sportSlug: page.slug,
        sportLabel: page.label,
        price: price.current_price,
        dayAgoPrice: then.get(team.id)?.price ?? null,
      },
    ]
  })
  const recent: RecentGame[] = games.map((g) => ({
    homeTeam: g.home_team,
    awayTeam: g.away_team,
    scores: g.scores,
    commenceTime: g.commence_time,
  }))
  const updated = prices.reduce<string | null>(
    (max, p) => (!max || p.last_updated > max ? p.last_updated : max),
    null
  )
  return { rows, recent, updated }
}

function percent(change: number) {
  return (
    <span className={change > 0 ? 'text-gain' : 'text-loss'}>
      {change > 0 ? '+' : '−'}
      {Math.abs(change).toFixed(1)}%
    </span>
  )
}

export default async function MoversPage() {
  const { rows, recent, updated } = await loadMovers()
  const { risers, fallers } = dailyMovers(rows)

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-12">
      <h1 className="mb-2 text-4xl font-extrabold tracking-[-0.045em]">
        Today&apos;s biggest movers
      </h1>
      <p className="mb-8 text-text-2">
        The team stocks that rose and fell most in the last 24 hours, and the
        game behind each move.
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

      {[
        { heading: 'Rising', movers: risers, empty: 'No team rose today.' },
        { heading: 'Falling', movers: fallers, empty: 'No team fell today.' },
      ].map(({ heading, movers, empty }) => (
        <section key={heading} className="mb-10">
          <h2 className="mb-2 text-xl font-extrabold tracking-[-0.03em]">
            {heading}
          </h2>
          {movers.length === 0 ? (
            <p className="text-sm text-text-3">{empty}</p>
          ) : (
            <ol className="divide-y divide-border border-y border-border">
              {movers.map(({ row, change }) => {
                const line = gameLine(row.name, recent)
                return (
                  <li key={row.id}>
                    <Link
                      href={`/teams/${row.sportSlug}/${row.abbreviation.toLowerCase()}`}
                      className="-mx-3 flex min-h-16 items-center gap-4 rounded-lg px-3 py-3 transition-colors hover:bg-surface"
                    >
                      <TeamAvatar
                        ticker={row.abbreviation}
                        color={row.color}
                        secondary={row.secondaryColor}
                        size="sm"
                        alt={`${row.name} logo`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{row.name}</p>
                        <p className="text-xs text-text-2">
                          {row.sportLabel}
                          {' · '}
                          {line ?? 'No game in the last day'}
                        </p>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="font-extrabold">
                          <Coins value={row.price} decimals={2} />
                        </p>
                        <p className="text-xs">{percent(change)}</p>
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ol>
          )}
        </section>
      ))}

      <section className="mb-12 space-y-3 text-text-2">
        <h2 className="text-xl font-extrabold tracking-[-0.03em] text-foreground">
          Why prices move
        </h2>
        <p>
          A team&apos;s share price follows its chance to win the championship,
          and every share pays 100 Sporty Coins if the team wins it all. A win
          usually lifts that chance and a loss cuts it, but a rival&apos;s
          result or an injury can move a team that didn&apos;t play.
        </p>
        <p>
          Championship odds by sport:{' '}
          {ODDS_SPORTS.map((p, i) => (
            <span key={p.noun}>
              {i > 0 ? ', ' : ''}
              <Link
                href={`/odds/${p.noun}`}
                className="font-semibold text-foreground underline"
              >
                {p.noun}
              </Link>
            </span>
          ))}
          .
        </p>
      </section>

      <section className="text-center">
        <h2 className="mb-3 text-3xl font-extrabold tracking-[-0.045em]">
          Catch the next move
        </h2>
        <p className="mb-6 text-text-2">
          Back a team before its next game with 1,000 Sporty Coins.
        </p>
        <GetAppButtons className="justify-center" />
      </section>
    </div>
  )
}

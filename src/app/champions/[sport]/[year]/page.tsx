import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { TeamAvatar } from '@/components/team-avatar'
import { Coins } from '@/components/coin'
import {
  getChampionPrices,
  getChampions,
  getPublicTeams,
} from '@/lib/services/website-data'
import { getSportPage, sportSlug } from '../../../teams/sports'
import { getOddsSport } from '../../../odds/sports'
import { payoutMultiple, seasonLabel, seasonLow } from '../../season-result'
import { ChampionChart } from './champion-chart'

interface ChampionPageProps {
  params: Promise<{ sport: string; year: string }>
}

// A finished season doesn't change; new ones appear on the daily rebuild.
export const revalidate = 86400

export async function generateStaticParams() {
  const champions = await getChampions()
  return champions.map((c) => ({
    sport: sportSlug(c.sport),
    year: String(c.season_year),
  }))
}

async function loadSeason(slug: string, yearParam: string) {
  const page = getSportPage(slug)
  const year = Number(yearParam)
  if (!page || !Number.isInteger(year)) return null
  const champion = (await getChampions()).find(
    (c) => c.sport === page.sport && c.season_year === year
  )
  if (!champion) return null
  const [teams, prices] = await Promise.all([
    getPublicTeams(page.sport),
    champion.decided_at
      ? getChampionPrices(page.sport, year)
      : Promise.resolve([]),
  ])
  const team = teams.find((t) => t.id === champion.champion_team_id)
  if (!team) return null
  return { page, year, champion, team, prices }
}

export async function generateMetadata({
  params,
}: ChampionPageProps): Promise<Metadata> {
  const { sport, year } = await params
  const season = await loadSeason(sport, year)
  if (!season) return { title: 'Season Not Found' }
  const label = seasonLabel(season.page.sport, season.year)
  const title = `${season.team.full_name}: ${label} ${season.page.label} Champions`
  const description = `How the ${season.team.full_name} stock climbed to the ${label} ${season.page.noun} championship, and what every share paid.`
  const url = `https://sportystocks.com/champions/${season.page.slug}/${season.year}`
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

const dayLabel = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })

export default async function ChampionPage({ params }: ChampionPageProps) {
  const { sport, year } = await params
  const season = await loadSeason(sport, year)
  if (!season) notFound()
  const { page, champion, team, prices } = season

  const label = seasonLabel(page.sport, season.year)
  const low = seasonLow(prices)
  const multiple = low
    ? payoutMultiple(low.price, champion.payout_per_share)
    : null
  const last = prices.at(-1)
  const decided = champion.decided_at
    ? new Date(champion.decided_at).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'America/Toronto',
      })
    : null
  const others = (await getChampions()).filter(
    (c) => !(c.sport === champion.sport && c.season_year === season.year)
  )
  const oddsPage = getOddsSport(page.noun)

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-12">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-text-3">
        {label} {page.noun} champions
      </p>
      <div className="mb-4 flex items-center gap-4">
        <TeamAvatar
          ticker={team.team_abbreviation}
          color={team.color}
          secondary={team.secondary_color}
          size="md"
          alt={`${team.full_name} logo`}
        />
        <h1 className="text-4xl font-extrabold tracking-[-0.045em]">
          {team.full_name}
        </h1>
      </div>
      <p className="mb-8 text-text-2">
        The {team.full_name} won the {label} {page.noun} championship
        {decided ? ` on ${decided}` : ''}, and every share of their stock paid{' '}
        <Coins value={champion.payout_per_share} decimals={0} />.
      </p>

      <dl className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {low ? (
          <div className="rounded-xl bg-surface p-4">
            <dt className="text-xs text-text-2">Season low</dt>
            <dd className="text-xl font-extrabold tabular-nums">
              <Coins value={low.price} decimals={2} />
            </dd>
            <dd className="text-xs text-text-3">{dayLabel(low.day)}</dd>
          </div>
        ) : null}
        {multiple ? (
          <div className="rounded-xl bg-surface p-4">
            <dt className="text-xs text-text-2">Paid from the low</dt>
            <dd className="text-xl font-extrabold tabular-nums text-gain">
              {Math.floor(multiple).toLocaleString('en-US')}×
            </dd>
            <dd className="text-xs text-text-3">per share</dd>
          </div>
        ) : null}
        <div className="rounded-xl bg-surface p-4">
          <dt className="text-xs text-text-2">Players paid</dt>
          <dd className="text-xl font-extrabold tabular-nums">
            {champion.winner_players.toLocaleString('en-US')}
          </dd>
          <dd className="text-xs text-text-3">
            <Coins value={champion.amount_paid} decimals={0} /> in total
          </dd>
        </div>
      </dl>

      {prices.length > 1 ? (
        <section aria-label="Price chart" className="mb-10">
          <ChampionChart points={prices} />
          {last ? (
            <p className="mt-2 text-sm text-text-2">
              The share price each day of the season, up to{' '}
              <Coins value={last.price} decimals={2} /> before the title was
              decided.
            </p>
          ) : null}
        </section>
      ) : null}

      <section className="mb-12 space-y-3 text-text-2">
        <h2 className="text-xl font-extrabold tracking-[-0.03em] text-foreground">
          How a championship pays
        </h2>
        <p>
          A team&apos;s share price follows its chance to win the championship.
          When the season ends, every share of the champion pays{' '}
          <Coins value={champion.payout_per_share} decimals={0} /> and every
          other team&apos;s shares retire at zero.{' '}
          {champion.players > 0
            ? `${champion.players.toLocaleString('en-US')} players held a ${page.noun} team when this season ended.`
            : null}
        </p>
        <p>
          <Link
            href={`/teams/${page.slug}/${team.team_abbreviation.toLowerCase()}`}
            className="font-semibold text-foreground underline"
          >
            See the {team.full_name} stock today
          </Link>
          {oddsPage ? (
            <>
              {' or '}
              <Link
                href={`/odds/${oddsPage.noun}`}
                className="font-semibold text-foreground underline"
              >
                this season&apos;s {page.noun} championship odds
              </Link>
            </>
          ) : null}
          .
        </p>
      </section>

      {others.length > 0 ? (
        <section className="mb-12">
          <h2 className="mb-3 text-xl font-extrabold tracking-[-0.03em]">
            Other champions
          </h2>
          <ul className="space-y-2">
            {others.map((c) => {
              const slug = sportSlug(c.sport)
              const otherPage = getSportPage(slug)
              return (
                <li key={`${c.sport}-${c.season_year}`}>
                  <Link
                    href={`/champions/${slug}/${c.season_year}`}
                    className="font-semibold underline"
                  >
                    {seasonLabel(c.sport, c.season_year)} {otherPage?.noun}
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      <section className="text-center">
        <h2 className="mb-3 text-3xl font-extrabold tracking-[-0.045em]">
          Who wins it next?
        </h2>
        <p className="mb-6 text-text-2">
          Back next season&apos;s champion in the app with 1,000 Sporty Coins.
        </p>
        <GetAppButtons className="justify-center" />
      </section>
    </div>
  )
}

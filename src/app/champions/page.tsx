import Link from 'next/link'
import type { Metadata } from 'next'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { TeamAvatar } from '@/components/team-avatar'
import { Coins } from '@/components/coin'
import { getChampions, getPublicTeams } from '@/lib/services/website-data'
import { getSportPage, sportSlug } from '../teams/sports'
import { seasonLabel } from './season-result'

// New champions appear on the daily rebuild.
export const revalidate = 86400

const title = 'Sporty Stocks Champions'
const description =
  'Every finished season on Sporty Stocks: the champion, how its stock climbed and what each share paid.'

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: 'https://sportystocks.com/champions' },
  openGraph: {
    title,
    description,
    url: 'https://sportystocks.com/champions',
  },
}

export default async function ChampionsPage() {
  const [champions, teams] = await Promise.all([
    getChampions(),
    getPublicTeams(),
  ])
  const teamById = new Map(teams.map((t) => [t.id, t]))

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-12">
      <h1 className="mb-2 text-4xl font-extrabold tracking-[-0.045em]">
        Champions
      </h1>
      <p className="mb-8 text-text-2">
        Every finished season, the team that won it and what each of its shares
        paid.
      </p>

      {champions.length === 0 ? (
        <p className="text-text-3">No season has finished yet.</p>
      ) : (
        <ol className="mb-12 divide-y divide-border border-y border-border">
          {champions.map((c) => {
            const team = teamById.get(c.champion_team_id)
            const slug = sportSlug(c.sport)
            const page = getSportPage(slug)
            if (!team || !page) return null
            return (
              <li key={`${c.sport}-${c.season_year}`}>
                <Link
                  href={`/champions/${slug}/${c.season_year}`}
                  className="-mx-3 flex min-h-16 items-center gap-4 rounded-lg px-3 py-3 transition-colors hover:bg-surface"
                >
                  <TeamAvatar
                    ticker={team.team_abbreviation}
                    color={team.color}
                    secondary={team.secondary_color}
                    size="sm"
                    alt={`${team.full_name} logo`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{team.full_name}</p>
                    <p className="text-xs text-text-2">
                      {seasonLabel(c.sport, c.season_year)} {page.noun}
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-extrabold">
                      <Coins value={c.amount_paid} decimals={0} />
                    </p>
                    <p className="text-xs text-text-2">
                      paid to {c.winner_players.toLocaleString('en-US')} players
                    </p>
                  </div>
                </Link>
              </li>
            )
          })}
        </ol>
      )}

      <section className="text-center">
        <h2 className="mb-3 text-3xl font-extrabold tracking-[-0.045em]">
          Pick this season&apos;s champion
        </h2>
        <p className="mb-6 text-text-2">
          Every share of the champion pays 100 Sporty Coins. Start with 1,000.
        </p>
        <GetAppButtons className="justify-center" />
      </section>
    </div>
  )
}

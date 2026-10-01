import Link from 'next/link'
import type { Metadata } from 'next'
import { getAllTeams } from '@/lib/supabase/repositories/team'
import { TeamAvatar } from '@/components/team-avatar'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'

export const metadata: Metadata = {
  title: 'All Teams - Trade NFL, NHL, NBA & MLB Team Shares',
  description:
    'Browse every team on Sporty Stocks. Back NFL, NHL, NBA and MLB teams with Sporty Coins, free play money with no cash value.',
  alternates: {
    canonical: 'https://sportystocks.com/teams',
  },
  openGraph: {
    title: 'All Teams | Sporty Stocks',
    description:
      'Back NFL, NHL, NBA and MLB teams. See every team and its current share price.',
    url: 'https://sportystocks.com/teams',
    images: [
      {
        url: '/assets/meta-img.png',
        width: 1200,
        height: 630,
        alt: 'Sporty Stocks - All NFL, NHL, NBA & MLB Teams',
      },
    ],
  },
}

const SPORTS = ['NFL', 'NHL', 'NBA', 'MLB'] as const

export default async function TeamsPage() {
  const teams = await getAllTeams()

  const bySport = SPORTS.map((sport) => ({
    sport,
    teams: teams
      .filter((t) => t.sport === sport)
      .sort((a, b) => a.full_name.localeCompare(b.full_name)),
  }))

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-12">
      <div className="mb-8">
        <p className="mb-3 font-mono text-xs uppercase tracking-[0.12em] text-text-3">
          Every team, every league
        </p>
        <h1 className="mb-2 text-4xl font-extrabold tracking-[-0.045em]">
          All Teams
        </h1>
        <p className="text-text-2">
          Back your teams across the NFL, NHL, NBA and MLB.
        </p>
      </div>

      {/* Sport Navigation */}
      <nav aria-label="Leagues" className="mb-8 flex flex-wrap gap-2">
        {bySport.map(({ sport, teams: list }) => (
          <Link
            key={sport}
            href={`/teams/${sport.toLowerCase()}`}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-surface px-4 text-sm font-semibold hover:bg-border"
          >
            <span className="font-mono text-xs">{sport}</span>
            <span className="text-text-2">{list.length} teams</span>
          </Link>
        ))}
      </nav>

      {bySport.map(({ sport, teams: list }) => (
        <section key={sport} className="mb-6 rounded-xl bg-surface p-6">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="text-xl font-extrabold tracking-[-0.045em]">
              {sport} Teams
            </h2>
            <Link
              href={`/teams/${sport.toLowerCase()}`}
              className="inline-flex h-11 items-center rounded-lg px-3 text-sm font-semibold text-text-2 hover:bg-background hover:text-foreground"
            >
              View all
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {list.map((team) => (
              <Link
                key={team.id}
                href={`/teams/${sport.toLowerCase()}/${team.team_abbreviation.toLowerCase()}`}
                className="flex flex-col items-center rounded-md bg-background p-3 transition-colors hover:bg-border"
              >
                <TeamAvatar
                  ticker={team.team_abbreviation}
                  color={team.color}
                  size="sm"
                  alt={`${team.full_name} logo`}
                />
                <span className="mt-2 text-center font-mono text-xs font-medium">
                  {team.team_abbreviation}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ))}

      {/* CTA */}
      <section className="dark mt-10 rounded-xl bg-background p-8 text-center text-foreground">
        <h2 className="mb-3 text-3xl font-extrabold tracking-[-0.045em]">
          Pick your teams.
        </h2>
        <p className="mb-6 text-text-2">
          Start with 1,000 Sporty Coins in the app. Free play money, no cash
          value.
        </p>
        <GetAppButtons inverted className="justify-center" />
      </section>
    </div>
  )
}

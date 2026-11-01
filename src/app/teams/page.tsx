import Link from 'next/link'
import type { Metadata } from 'next'
import { getPublicTeams } from '@/lib/services/website-data'
import { TeamAvatar } from '@/components/team-avatar'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { SPORT_PAGES, sportTag } from './sports'

const description =
  'Browse every team on Sporty Stocks, across all major sports. Back your teams with Sporty Coins.'

export const metadata: Metadata = {
  title: 'All Teams - Team Shares Across All Major Sports',
  description,
  alternates: {
    canonical: 'https://sportystocks.com/teams',
  },
  openGraph: {
    title: 'All Teams | Sporty Stocks',
    description,
    url: 'https://sportystocks.com/teams',
    images: [
      {
        url: '/assets/meta-img.png',
        width: 1200,
        height: 630,
        alt: 'Sporty Stocks - every team across all major sports',
      },
    ],
  },
}

// Cached and refreshed every 15 minutes, like the team pages.
export const revalidate = 900

export default async function TeamsPage() {
  const teams = await getPublicTeams()

  const bySport = SPORT_PAGES.map((page) => ({
    ...page,
    tag: sportTag(page),
    teams: teams
      .filter((t) => t.sport === page.sport)
      .sort((a, b) => a.full_name.localeCompare(b.full_name)),
  }))

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-12">
      <h1 className="mb-2 text-4xl font-extrabold tracking-[-0.045em]">
        All teams
      </h1>
      <p className="mb-8 text-text-2">
        {teams.length > 0 ? `${teams.length} teams` : 'Every team'} across all
        major sports.
      </p>

      <nav aria-label="Sports" className="mb-10 flex flex-wrap gap-2">
        {bySport.map(({ slug, tag }) => (
          <Link
            key={slug}
            href={`/teams/${slug}`}
            className="inline-flex h-11 items-center rounded-lg bg-surface px-4 text-sm font-semibold hover:bg-border"
          >
            {tag}
          </Link>
        ))}
      </nav>

      {bySport.map(({ slug, tag, teams: list }) => (
        <section key={slug} className="mb-10">
          <h2 className="mb-4 text-xl font-extrabold tracking-[-0.045em]">
            <Link href={`/teams/${slug}`} className="hover:text-text-2">
              {tag}
            </Link>
          </h2>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
            {list.map((team) => (
              <Link
                key={team.id}
                href={`/teams/${slug}/${team.team_abbreviation.toLowerCase()}`}
                className="flex flex-col items-center rounded-lg p-3 transition-colors hover:bg-surface"
              >
                <TeamAvatar
                  ticker={team.team_abbreviation}
                  color={team.color}
                  secondary={team.secondary_color}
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

      <section className="mt-6 border-t border-border pt-10 text-center">
        <h2 className="mb-3 text-3xl font-extrabold tracking-[-0.045em]">
          Pick your teams.
        </h2>
        <p className="mb-6 text-text-2">
          Start with 1,000 Sporty Coins in the app.
        </p>
        <GetAppButtons className="justify-center" />
      </section>
    </div>
  )
}

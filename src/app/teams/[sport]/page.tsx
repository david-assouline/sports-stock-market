import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { TeamAvatar } from '@/components/team-avatar'
import { Coins } from '@/components/coin'
import {
  getPublicTeamPrices,
  getPublicTeams,
} from '@/lib/services/website-data'
import { getOddsSport } from '../../odds/sports'
import { SPORT_PAGES, formatOdds, getSportPage, sportTag } from '../sports'

interface SportPageProps {
  params: Promise<{ sport: string }>
}

// Cached and refreshed every 15 minutes, like the team pages. Only the listed
// sports exist; any other slug is a 404.
export const revalidate = 900
export const dynamicParams = false

export function generateStaticParams() {
  return SPORT_PAGES.map(({ slug }) => ({ sport: slug }))
}

export async function generateMetadata({
  params,
}: SportPageProps): Promise<Metadata> {
  const { sport } = await params
  const page = getSportPage(sport)
  if (!page) return { title: 'Sport Not Found' }

  const title = `${page.label} Stocks - Back Every ${page.label} Team`
  const description = `Back every ${page.noun} team on the sports stock market. Share prices move with championship odds. Free to play with Sporty Coins.`
  const url = `https://sportystocks.com/teams/${page.slug}`

  return {
    title,
    description,
    keywords: [
      `${page.noun} stocks`,
      `${page.noun} stock market`,
      `${page.noun} championship odds`,
      'sports stock market',
    ],
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      images: [
        {
          url: '/assets/meta-img.png',
          width: 1200,
          height: 630,
          alt: `${page.label} stocks on Sporty Stocks`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ['/assets/meta-img.png'],
    },
  }
}

export default async function SportPage({ params }: SportPageProps) {
  const { sport } = await params
  const page = getSportPage(sport)
  if (!page) notFound()

  const teams = (await getPublicTeams(page.sport)).sort((a, b) =>
    a.full_name.localeCompare(b.full_name)
  )
  const prices = await getPublicTeamPrices(teams.map((t) => t.id))
  const priceByTeam = new Map(prices.map((p) => [p.team_id, p]))

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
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
            name: page.label,
            item: `https://sportystocks.com/teams/${page.slug}`,
          },
        ],
      },
      {
        '@type': 'ItemList',
        name: `${page.label} teams`,
        numberOfItems: teams.length,
        itemListElement: teams.map((team, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: team.full_name,
          url: `https://sportystocks.com/teams/${page.slug}/${team.team_abbreviation.toLowerCase()}`,
        })),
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
        <Link
          href="/teams"
          className="-ml-3 mb-6 inline-flex h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-text-2 hover:bg-surface hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          All teams
        </Link>

        <h1 className="mb-2 text-4xl font-extrabold tracking-[-0.045em]">
          {sportTag(page)} stocks
        </h1>
        <p className="mb-8 text-text-2">
          All {teams.length} {page.noun} teams. Prices follow each team&apos;s
          championship odds.
          {getOddsSport(page.noun) ? (
            <>
              {' '}
              <Link
                href={`/odds/${page.noun}`}
                className="font-semibold text-foreground underline"
              >
                See them ranked by odds
              </Link>
              .
            </>
          ) : null}
        </p>

        <ul className="mb-12 divide-y divide-border border-y border-border">
          {teams.map((team) => {
            const price = priceByTeam.get(team.id)
            return (
              <li key={team.id}>
                <Link
                  href={`/teams/${page.slug}/${team.team_abbreviation.toLowerCase()}`}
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
                    <p className="font-mono text-xs text-text-3">
                      {team.team_abbreviation}
                    </p>
                  </div>
                  {price ? (
                    <div className="text-right">
                      <p className="font-semibold">
                        <Coins value={price.current_price} decimals={2} />
                      </p>
                      <p className="text-xs text-text-2">
                        {formatOdds(price.championship_win_probability)} to win
                      </p>
                    </div>
                  ) : null}
                </Link>
              </li>
            )
          })}
        </ul>

        <section className="text-center">
          <h2 className="mb-3 text-3xl font-extrabold tracking-[-0.045em]">
            Back your {page.noun} team.
          </h2>
          <p className="mb-6 text-text-2">
            Start with 1,000 Sporty Coins in the app. If your team wins it all,
            every share pays 100 SC.
          </p>
          <GetAppButtons className="justify-center" />
        </section>
      </div>
    </>
  )
}

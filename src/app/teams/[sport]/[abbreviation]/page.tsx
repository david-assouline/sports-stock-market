import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { TeamPageContent } from './team-page-content'
import { createStaticClient, fetchTeamData } from './team-data'
import type { PriceHistoryPoint } from '@/lib/services/market-data'
import { formatCoinsText } from '@sporty/brand'
import {
  formatOdds,
  getSportPage,
  returnIfChampion,
  sportSlug,
  sportTag,
} from '../../sports'

// Prices move a few times a day; refresh the cached page at most every 15 min.
export const revalidate = 900

interface TeamPageProps {
  params: Promise<{ sport: string; abbreviation: string }>
}

/**
 * Every chart range (90 days, about 600 rows), read here so the page's HTML
 * (what search engines index) shows the real 7-day change and the range
 * buttons switch without a request or a Supabase client in the browser.
 * Newest first, then reversed: if a team ever passes PostgREST's 1000-row
 * cap, the oldest points drop, not today's.
 */
async function fetchHistory(teamId: string): Promise<PriceHistoryPoint[]> {
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - 90)
  const { data } = await createStaticClient()
    .from('team_price_history')
    .select('price, timestamp')
    .eq('team_id', teamId)
    .gte('timestamp', cutoff.toISOString())
    .order('timestamp', { ascending: false })
    .limit(1000)
  return (data ?? []).reverse().flatMap((r) =>
    r.timestamp
      ? [
          {
            date: new Date(r.timestamp).toISOString().split('T')[0] ?? '',
            price: r.price,
          },
        ]
      : []
  )
}

export async function generateStaticParams() {
  const supabase = createStaticClient()
  const { data: teams } = await supabase
    .from('teams')
    .select('team_abbreviation, sport')

  return (
    teams?.map((team) => ({
      sport: sportSlug(team.sport),
      abbreviation: team.team_abbreviation.toLowerCase(),
    })) || []
  )
}

export async function generateMetadata({
  params,
}: TeamPageProps): Promise<Metadata> {
  const { sport, abbreviation } = await params
  const page = getSportPage(sport)
  if (!page) return { title: 'Team Not Found' }

  const team = await fetchTeamData(abbreviation.toUpperCase(), page.sport)
  if (!team) return { title: 'Team Not Found' }

  const priceStr = formatCoinsText(team.currentPrice, { decimals: 2 })
  const oddsStr = formatOdds(team.championshipProbability)
  const changeSign = team.priceChange >= 0 ? '+' : ''
  const changeStr = `${changeSign}${team.priceChangePercent.toFixed(2)}% today`

  const title = `${team.fullName} Stock Price: ${priceStr}`
  const description =
    `Back the ${team.fullName} (${team.abbreviation}) on Sporty Stocks. ` +
    `Current price: ${priceStr} (${changeStr}). Championship odds: ${oddsStr}. ` +
    `Each share pays 100 SC if the ${team.teamName} win the championship. Free to play with Sporty Coins.`
  const url = `https://sportystocks.com/teams/${page.slug}/${abbreviation.toLowerCase()}`

  return {
    title,
    description,
    keywords: [
      `${team.fullName} stock`,
      `${team.abbreviation} shares`,
      `${team.fullName} championship odds`,
      `${page.noun} stock market`,
      'sports stock market',
      'Sporty Stocks',
    ],
    alternates: { canonical: url },
    openGraph: {
      title: `${team.fullName} Stock: ${priceStr} | Sporty Stocks`,
      description,
      url,
      // The image is opengraph-image.tsx: the team's live price card.
    },
    twitter: {
      card: 'summary_large_image',
      title: `${team.fullName} Stock: ${priceStr} | Sporty Stocks`,
      description,
    },
  }
}

export default async function TeamPage({ params }: TeamPageProps) {
  const { sport, abbreviation } = await params
  const page = getSportPage(sport)
  if (!page) notFound()

  const team = await fetchTeamData(abbreviation.toUpperCase(), page.sport)
  if (!team) notFound()

  const oddsStr = formatOdds(team.championshipProbability)
  const priceStr = formatCoinsText(team.currentPrice, { decimals: 2 })
  const upside = `${returnIfChampion(team.currentPrice).toFixed(0)}%`
  const url = `https://sportystocks.com/teams/${page.slug}/${abbreviation.toLowerCase()}`

  // One source for the visible FAQ and its structured data.
  const faqs = [
    {
      question: `What happens if the ${team.teamName} win the championship?`,
      answer: `Each ${team.abbreviation} share pays 100 SC. At today's price of ${priceStr}, that is a ${upside} return.`,
    },
    {
      question: `Why does the ${team.abbreviation} price move?`,
      answer: `Prices follow championship odds from real sportsbooks. The ${team.teamName} currently have a ${oddsStr} chance, so a share costs ${priceStr}. Better odds mean a higher price.`,
    },
    {
      question: `Can I sell ${team.abbreviation} shares before the season ends?`,
      answer: `Yes. Sell any time the market is open to lock in gains or cut losses. Trading may pause briefly during live games.`,
    },
  ]

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SportsTeam',
        '@id': `${url}#team`,
        name: team.fullName,
        sport: page.schemaSport,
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
            name: 'Teams',
            item: 'https://sportystocks.com/teams',
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: page.label,
            item: `https://sportystocks.com/teams/${page.slug}`,
          },
          {
            '@type': 'ListItem',
            position: 4,
            name: team.fullName,
            item: url,
          },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: { '@type': 'Answer', text: faq.answer },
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
      <TeamPageContent
        team={team}
        history={await fetchHistory(team.id)}
        sportSlug={page.slug}
        sportLabel={sportTag(page)}
        faqs={faqs}
      />
    </>
  )
}

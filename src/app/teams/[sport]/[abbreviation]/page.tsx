import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { TeamPageContent } from './team-page-content'
import type {
  Database,
  Sport,
  Team,
  TeamPrice,
  TeamPriceHistory,
} from '@/lib/supabase/types'
import type { SerializedTeamWithPricing } from '@/lib/services/market-data'
import { formatCoinsText } from '@sporty/brand'
import {
  formatOdds,
  getSportPage,
  returnIfChampion,
  sportTag,
} from '../../sports'

// Static anon client — no cookies, safe for generateStaticParams, generateMetadata, and SSG
function createStaticClient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

// Prices move a few times a day; refresh the cached page at most every 15 min.
export const revalidate = 900

interface TeamPageProps {
  params: Promise<{ sport: string; abbreviation: string }>
}

async function fetchTeamData(abbreviation: string, sport: Sport) {
  const supabase = createStaticClient()

  const { data: teamData } = await supabase
    .from('teams')
    .select('*')
    .eq('sport', sport)
    .ilike('team_abbreviation', abbreviation)
    .single()

  if (!teamData) return null

  const team = teamData as Team

  const { data: pricingData } = await supabase
    .from('team_prices')
    .select('*')
    .eq('team_id', team.id)
    .single()

  const pricing = pricingData as TeamPrice | null

  if (!pricing) return null

  const oneDayAgo = new Date()
  oneDayAgo.setDate(oneDayAgo.getDate() - 1)

  const { data: previousPriceData } = await supabase
    .from('team_price_history')
    .select('price')
    .eq('team_id', team.id)
    .lte('timestamp', oneDayAgo.toISOString())
    .order('timestamp', { ascending: false })
    .limit(1)
    .single()

  const previousPrice = previousPriceData as Pick<
    TeamPriceHistory,
    'price'
  > | null
  const priceChange = previousPrice
    ? pricing.current_price - previousPrice.price
    : 0
  const priceChangePercent =
    previousPrice && previousPrice.price > 0
      ? (priceChange / previousPrice.price) * 100
      : 0

  const serialized: SerializedTeamWithPricing = {
    id: team.id,
    fullName: team.full_name,
    city: team.city,
    teamName: team.team_name,
    abbreviation: team.team_abbreviation,
    sport: team.sport,
    color: team.color,
    secondaryColor: team.secondary_color,
    currentPrice: pricing.current_price,
    priceChange,
    priceChangePercent,
    championshipProbability: pricing.championship_win_probability,
    lastUpdated: new Date(pricing.last_updated).toISOString(),
    isLocked: team.is_locked || false,
    lockReason: team.lock_reason || undefined,
    lockedUntil: team.locked_until
      ? new Date(team.locked_until).toISOString()
      : undefined,
  }

  return serialized
}

export async function generateStaticParams() {
  const supabase = createStaticClient()
  const { data: teams } = await supabase
    .from('teams')
    .select('team_abbreviation, sport')

  return (
    teams?.map((team) => ({
      sport: team.sport.toLowerCase(),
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
      images: [
        {
          url: '/assets/meta-img.png',
          width: 1200,
          height: 630,
          alt: `${team.fullName} on Sporty Stocks`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${team.fullName} Stock: ${priceStr} | Sporty Stocks`,
      description,
      images: ['/assets/meta-img.png'],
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
        sportSlug={page.slug}
        sportLabel={sportTag(page)}
        faqs={faqs}
      />
    </>
  )
}

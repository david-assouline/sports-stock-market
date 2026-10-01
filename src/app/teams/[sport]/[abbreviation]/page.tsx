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

// Static anon client — no cookies, safe for generateStaticParams, generateMetadata, and SSG
function createStaticClient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

interface TeamPageProps {
  params: Promise<{ sport: string; abbreviation: string }>
}

const sportConfig: Record<
  string,
  { name: string; fullName: string; championship: string; sport: Sport }
> = {
  nfl: {
    name: 'NFL',
    fullName: 'National Football League',
    championship: 'Super Bowl',
    sport: 'NFL',
  },
  nhl: {
    name: 'NHL',
    fullName: 'National Hockey League',
    championship: 'Stanley Cup',
    sport: 'NHL',
  },
  nba: {
    name: 'NBA',
    fullName: 'National Basketball Association',
    championship: 'NBA Finals',
    sport: 'NBA',
  },
  mlb: {
    name: 'MLB',
    fullName: 'Major League Baseball',
    championship: 'World Series',
    sport: 'MLB',
  },
}

const sportDescription: Record<Sport, string> = {
  NFL: 'American football',
  NHL: 'ice hockey',
  NBA: 'basketball',
  MLB: 'baseball',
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
  const config = sportConfig[sport.toLowerCase()]
  if (!config) return { title: 'Team Not Found' }

  const team = await fetchTeamData(abbreviation.toUpperCase(), config.sport)
  if (!team) return { title: 'Team Not Found' }

  const priceStr = formatCoinsText(team.currentPrice, { decimals: 2 })
  const oddsStr = `${(team.championshipProbability * 100).toFixed(1)}%`
  const changeSign = team.priceChange >= 0 ? '+' : ''
  const changeStr = `${changeSign}${team.priceChangePercent.toFixed(2)}% today`

  const title = `${team.fullName} Stock Price — ${priceStr} | Sporty Stocks`
  const description =
    `Back the ${team.fullName} (${team.abbreviation}) on Sporty Stocks. ` +
    `Current price: ${priceStr} (${changeStr}). ${config.championship} odds: ${oddsStr}. ` +
    `Each share pays 100 SC if the ${team.teamName} win. Free to play with Sporty Coins.`

  return {
    title,
    description,
    keywords: [
      `${team.fullName} stock`,
      `${team.abbreviation} shares`,
      `${team.fullName} ${config.championship} odds`,
      `${team.teamName} championship probability`,
      `${config.name} stock market`,
      'sports stock market',
      'fantasy sports trading',
      'Sporty Stocks',
    ],
    alternates: {
      canonical: `https://sportystocks.com/teams/${sport.toLowerCase()}/${abbreviation.toLowerCase()}`,
    },
    openGraph: {
      title: `${team.fullName} Stock — ${priceStr} | Sporty Stocks`,
      description,
      url: `https://sportystocks.com/teams/${sport.toLowerCase()}/${abbreviation.toLowerCase()}`,
      images: [
        {
          url: '/assets/meta-img.png',
          width: 1200,
          height: 630,
          alt: `${team.fullName} - Sports Stock Market`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${team.fullName} Stock — ${priceStr} | Sporty Stocks`,
      description,
      images: ['/assets/meta-img.png'],
    },
  }
}

export default async function TeamPage({ params }: TeamPageProps) {
  const { sport, abbreviation } = await params
  const config = sportConfig[sport.toLowerCase()]
  if (!config) notFound()

  const team = await fetchTeamData(abbreviation.toUpperCase(), config.sport)
  if (!team) notFound()

  const oddsStr = `${(team.championshipProbability * 100).toFixed(1)}%`
  const priceStr = formatCoinsText(team.currentPrice, { decimals: 2 })
  const payoutMultiple =
    team.currentPrice > 0
      ? `${((100 / team.currentPrice - 1) * 100).toFixed(0)}%`
      : 'N/A'
  const sportDesc = sportDescription[config.sport] ?? config.name

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SportsTeam',
        '@id': `https://sportystocks.com/teams/${sport.toLowerCase()}/${abbreviation.toLowerCase()}#team`,
        name: team.fullName,
        sport:
          config.sport === 'NFL'
            ? 'American Football'
            : config.sport === 'NHL'
              ? 'Ice Hockey'
              : config.sport === 'MLB'
                ? 'Baseball'
                : 'Basketball',
        memberOf: {
          '@type': 'SportsOrganization',
          name: config.name,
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
            name: 'Teams',
            item: 'https://sportystocks.com/teams',
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: config.name,
            item: `https://sportystocks.com/teams/${sport.toLowerCase()}`,
          },
          {
            '@type': 'ListItem',
            position: 4,
            name: team.fullName,
            item: `https://sportystocks.com/teams/${sport.toLowerCase()}/${abbreviation.toLowerCase()}`,
          },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: `What is the current ${team.fullName} stock price?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `The current ${team.fullName} stock price is ${priceStr} per share on Sporty Stocks. This price reflects their implied ${config.championship} championship probability of ${oddsStr}. Prices update in real time as odds change.`,
            },
          },
          {
            '@type': 'Question',
            name: `What are ${team.fullName}'s ${config.championship} odds?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `${team.fullName} currently have a ${oddsStr} implied probability of winning the ${config.championship}, based on real-time sports betting market data. Their stock price of ${priceStr} reflects these odds.`,
            },
          },
          {
            '@type': 'Question',
            name: `What happens if ${team.fullName} wins the ${config.championship}?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `If ${team.fullName} win the ${config.championship}, each share you hold pays 100 SC. At the current price of ${priceStr}, that is a potential return of ${payoutMultiple}. 100 SC is the most a share can pay.`,
            },
          },
          {
            '@type': 'Question',
            name: `How does ${team.abbreviation} stock work on Sporty Stocks?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `${team.abbreviation} shares on Sporty Stocks represent a prediction on ${team.fullName} winning the ${config.championship}. You buy shares with Sporty Coins, play money with no cash value (new players start with 1,000 SC). The share price moves up and down as their championship odds change. If the ${team.teamName} win the championship, each share pays 100 SC. You can also sell before the season ends to lock in gains or cut losses.`,
            },
          },
          {
            '@type': 'Question',
            name: `Can I sell ${team.abbreviation} shares before the ${config.championship}?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `Yes. You can buy and sell ${team.fullName} shares at any time the market is open. Prices fluctuate throughout the ${config.name} season as ${config.championship} odds change. Selling before the final allows you to take profits if ${team.teamName}'s odds improve, or limit losses if they decline.`,
            },
          },
          {
            '@type': 'Question',
            name: `Is Sporty Stocks free to use?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `Yes. Sporty Stocks is completely free to play. Every new player gets 1,000 Sporty Coins, play money with no cash value, to buy shares of NFL, NBA, NHL and MLB teams. Sporty Coins have no cash value. Get the app on iOS or Android.`,
            },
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
      <TeamPageContent
        team={team}
        sport={sport.toLowerCase()}
        config={config}
        sportDesc={sportDesc}
        payoutMultiple={payoutMultiple}
      />
    </>
  )
}

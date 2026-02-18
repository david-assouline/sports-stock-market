import type { MetadataRoute } from 'next'
import { createClient } from '@supabase/supabase-js'
import { glossaryTerms } from '@/lib/data/glossary-terms'
import { generateAllPairs } from '@/lib/utils/comparison'
import type { Database } from '@/lib/supabase/types'

function createStaticClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://sportystocks.com'

  const [teamEntries, nflCompare, nhlCompare, nbaCompare] = await Promise.all([
    teamPages(baseUrl),
    comparePages(baseUrl, 'NFL'),
    comparePages(baseUrl, 'NHL'),
    comparePages(baseUrl, 'NBA'),
  ])

  return [
    ...staticPages(baseUrl),
    ...teamEntries,
    ...glossaryPages(baseUrl),
    ...nflCompare,
    ...nhlCompare,
    ...nbaCompare,
  ]
}

function staticPages(baseUrl: string): MetadataRoute.Sitemap {
  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${baseUrl}/market`,
      lastModified: new Date(),
      changeFrequency: 'hourly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/leaderboard`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/teams`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/compare`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/compare/nfl`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/compare/nhl`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/compare/nba`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/glossary`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/how-to-play`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/learn`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.4,
    },
  ]
}

async function teamPages(baseUrl: string): Promise<MetadataRoute.Sitemap> {
  const supabase = createStaticClient()

  const sportPages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/teams/nfl`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/teams/nhl`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/teams/nba`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.7,
    },
  ]

  const { data: teams } = await supabase
    .from('teams')
    .select('team_abbreviation, sport')

  const teamEntries: MetadataRoute.Sitemap =
    teams?.map((team) => ({
      url: `${baseUrl}/teams/${team.sport.toLowerCase()}/${team.team_abbreviation.toLowerCase()}`,
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: 0.6,
    })) || []

  return [...sportPages, ...teamEntries]
}

function glossaryPages(baseUrl: string): MetadataRoute.Sitemap {
  return glossaryTerms.map((term) => ({
    url: `${baseUrl}/glossary/${term.slug}`,
    lastModified: new Date(),
    changeFrequency: 'monthly' as const,
    priority: 0.5,
  }))
}

async function comparePages(
  baseUrl: string,
  sport: 'NFL' | 'NHL' | 'NBA'
): Promise<MetadataRoute.Sitemap> {
  const supabase = createStaticClient()

  const { data: teams } = await supabase
    .from('teams')
    .select('team_abbreviation')
    .eq('sport', sport)
    .order('team_abbreviation')

  if (!teams) return []

  const abbreviations = teams.map((t) => t.team_abbreviation)
  const pairs = generateAllPairs(abbreviations)

  return pairs.map((pair) => ({
    url: `${baseUrl}/compare/${sport.toLowerCase()}/${pair.slug}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: 0.4,
  }))
}

import type { MetadataRoute } from 'next'
import { createClient } from '@supabase/supabase-js'
import { glossaryTerms } from '@/lib/data/glossary-terms'
import { generateAllPairs } from '@/lib/utils/comparison'
import type { Database, Sport } from '@/lib/supabase/types'
import { SPORT_PAGES } from './teams/sports'
import { COMPARE_SPORTS } from './compare/sports'
import { ODDS_SPORTS } from './odds/sports'

function createStaticClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

// Rebuilt daily so new teams appear without a deploy.
export const revalidate = 86400

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://sportystocks.com'

  const [teamEntries, ...compareEntries] = await Promise.all([
    teamPages(baseUrl),
    ...COMPARE_SPORTS.map((s) => comparePages(baseUrl, s.sport, s.slug)),
  ])

  return [
    ...staticPages(baseUrl),
    ...teamEntries,
    ...glossaryPages(baseUrl),
    ...compareEntries.flat(),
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
      url: `${baseUrl}/teams`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.8,
    },
    ...ODDS_SPORTS.map((s) => ({
      url: `${baseUrl}/odds/${s.noun}`,
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: 0.8,
    })),
    // The download page: where every store call to action points.
    {
      url: `${baseUrl}/app`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/draft`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/compare`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.7,
    },
    ...COMPARE_SPORTS.map((s) => ({
      url: `${baseUrl}/compare/${s.slug}`,
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: 0.7,
    })),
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

  // Every sport hub, baseball included.
  const sportPages: MetadataRoute.Sitemap = SPORT_PAGES.map((s) => ({
    url: `${baseUrl}/teams/${s.slug}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: 0.7,
  }))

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
  sport: Sport,
  slug: string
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
    url: `${baseUrl}/compare/${slug}/${pair.slug}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: 0.4,
  }))
}

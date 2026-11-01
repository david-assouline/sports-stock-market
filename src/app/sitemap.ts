import type { MetadataRoute } from 'next'
import { createClient } from '@supabase/supabase-js'
import { glossaryTerms } from '@/lib/data/glossary-terms'
import { getDivisionPairs } from '@/lib/services/website-data'
import type { Database, Sport } from '@/lib/supabase/types'
import { SPORT_PAGES, sportSlug } from './teams/sports'
import { COMPARE_SPORTS } from './compare/sports'
import { ODDS_SPORTS } from './odds/sports'
import { getChampions } from '@/lib/services/website-data'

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

  const [teamEntries, championEntries, ...compareEntries] = await Promise.all([
    teamPages(baseUrl),
    championPages(baseUrl),
    ...COMPARE_SPORTS.map((s) => comparePages(baseUrl, s.sport, s.slug)),
  ])

  return [
    ...staticPages(baseUrl),
    ...teamEntries,
    ...glossaryPages(baseUrl),
    ...championEntries,
    ...compareEntries.flat(),
  ]
}

async function championPages(baseUrl: string): Promise<MetadataRoute.Sitemap> {
  const champions = await getChampions()
  return [
    {
      url: `${baseUrl}/champions`,
      lastModified: new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    },
    ...champions.map((c) => ({
      url: `${baseUrl}/champions/${sportSlug(c.sport)}/${c.season_year}`,
      lastModified: new Date(),
      changeFrequency: 'monthly' as const,
      priority: 0.5,
    })),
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
    {
      url: `${baseUrl}/movers`,
      lastModified: new Date(),
      changeFrequency: 'hourly' as const,
      priority: 0.8,
    },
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
      url: `${baseUrl}/teams/${sportSlug(team.sport)}/${team.team_abbreviation.toLowerCase()}`,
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

// Only division matchups go in the sitemap: they're the comparisons people
// search for, and ~1,400 near-identical pairs risked a thin-content judgement.
// The rest still render, marked noindex.
async function comparePages(
  baseUrl: string,
  sport: Sport,
  slug: string
): Promise<MetadataRoute.Sitemap> {
  const pairs = await getDivisionPairs(sport)
  return [...pairs.keys()].sort().map((pair) => ({
    url: `${baseUrl}/compare/${slug}/${pair}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: 0.5,
  }))
}

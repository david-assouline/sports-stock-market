import Link from 'next/link'
import { LandingFooter } from '@/components/landing-footer'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { SiteHeader } from '@/components/marketing/site-header'
import type { Metadata } from 'next'
import {
  glossaryTerms,
  glossaryCategories,
  type GlossaryCategory,
} from '@/lib/data/glossary-terms'

export const metadata: Metadata = {
  title: 'Sports Stock Market Glossary - Trading Terms Explained',
  description:
    'Learn sports stock market terminology. Definitions and explanations for trading terms, strategies, and concepts used in sports stock trading.',
  keywords: [
    'sports stock market glossary',
    'trading terms',
    'sports stocks definition',
    'stock market terminology',
    'trading vocabulary',
  ],
  alternates: {
    canonical: 'https://sportystocks.com/glossary',
  },
  openGraph: {
    title: 'Sports Stock Market Glossary | Sporty Stocks',
    description:
      'Complete glossary of sports stock market terms. Learn trading concepts, strategies, and platform features.',
    url: 'https://sportystocks.com/glossary',
    images: [
      {
        url: '/assets/meta-img.png',
        width: 1200,
        height: 630,
        alt: 'Sporty Stocks - Sports Stock Market Glossary',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Sports Stock Market Glossary | Sporty Stocks',
    description:
      'Complete glossary of sports stock market terms. Learn trading concepts, strategies, and platform features.',
    images: ['/assets/meta-img.png'],
  },
}

export default function GlossaryPage() {
  const sortedTerms = [...glossaryTerms].sort((a, b) =>
    a.term.localeCompare(b.term)
  )
  const categories = Object.entries(glossaryCategories) as [
    GlossaryCategory,
    (typeof glossaryCategories)[GlossaryCategory],
  ][]

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'DefinedTermSet',
        name: 'Sports Stock Market Glossary',
        description:
          'A comprehensive glossary of sports stock market trading terms and concepts',
        url: 'https://sportystocks.com/glossary',
        hasDefinedTerm: sortedTerms.map((term) => ({
          '@type': 'DefinedTerm',
          name: term.term,
          description: term.shortDefinition,
          url: `https://sportystocks.com/glossary/${term.slug}`,
        })),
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
            name: 'Glossary',
            item: 'https://sportystocks.com/glossary',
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

      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-6 py-12">
        <div className="mb-8">
          <p className="mb-3 font-mono text-xs uppercase tracking-[0.12em] text-text-3">
            Glossary
          </p>
          <h1 className="mb-2 text-4xl font-extrabold tracking-[-0.045em]">
            Sports Stock Market Glossary
          </h1>
          <p className="max-w-2xl text-text-2">
            Every term you&apos;ll see on Sporty Stocks, in plain English. New
            to the game or brushing up, start here.
          </p>
        </div>

        {/* Category Filters */}
        <nav aria-label="Categories" className="mb-8 flex flex-wrap gap-2">
          {categories.map(([key, category]) => {
            const count = glossaryTerms.filter((t) => t.category === key).length
            return (
              <a
                key={key}
                href={`#${key}`}
                className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-surface px-4 text-sm font-semibold text-text-2 transition-colors hover:bg-border hover:text-foreground"
              >
                {category.label}
                <span className="font-mono text-xs text-text-3">{count}</span>
              </a>
            )
          })}
        </nav>

        {/* Terms by Category */}
        {categories.map(([key, category]) => {
          const categoryTerms = sortedTerms.filter((t) => t.category === key)
          if (categoryTerms.length === 0) return null
          return (
            <section key={key} id={key} className="mb-10 scroll-mt-20">
              <h2 className="mb-1 text-2xl font-extrabold tracking-[-0.045em]">
                {category.label}
              </h2>
              <p className="mb-4 text-sm text-text-2">{category.description}</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {categoryTerms.map((term) => (
                  <Link
                    key={term.slug}
                    href={`/glossary/${term.slug}`}
                    className="h-full rounded-xl bg-surface p-4 transition-colors hover:bg-border"
                  >
                    <h3 className="mb-1 font-semibold">{term.term}</h3>
                    <p className="line-clamp-2 text-sm text-text-2">
                      {term.shortDefinition}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )
        })}

        {/* All Terms A-Z */}
        <section className="mb-10">
          <h2 className="mb-4 text-2xl font-extrabold tracking-[-0.045em]">
            All Terms (A-Z)
          </h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {sortedTerms.map((term) => (
              <Link
                key={term.slug}
                href={`/glossary/${term.slug}`}
                className="flex min-h-11 items-center rounded-md bg-surface px-3 text-sm font-semibold transition-colors hover:bg-border"
              >
                {term.term}
              </Link>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="dark rounded-xl bg-background p-8 text-center text-foreground">
          <h2 className="mb-3 text-3xl font-extrabold tracking-[-0.045em]">
            Now play it.
          </h2>
          <p className="mb-6 text-text-2">
            Back NFL, NHL, NBA and MLB teams in the app. Start with 1,000 Sporty
            Coins, free play money with no cash value.
          </p>
          <GetAppButtons inverted className="justify-center" />
          <Link
            href="/how-to-play"
            className="mt-4 inline-flex h-11 items-center px-3 text-sm font-semibold text-text-2 hover:text-foreground"
          >
            How to play
          </Link>
        </section>
      </main>
      <LandingFooter />
    </>
  )
}

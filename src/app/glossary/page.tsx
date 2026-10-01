import Link from 'next/link'
import { LandingFooter } from '@/components/landing-footer'
import { PageCta } from '@/components/marketing/page-cta'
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
      'Sports stock market terms in plain English: trading concepts, strategies and how the game works.',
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
      'Sports stock market terms in plain English: trading concepts, strategies and how the game works.',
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
          'A glossary of sports stock market trading terms and concepts',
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
      <main className="mx-auto w-full max-w-2xl px-6 py-16 md:py-24">
        <h1 className="text-4xl font-extrabold tracking-[-0.045em] md:text-6xl">
          Glossary
        </h1>
        <p className="mt-6 text-xl leading-relaxed text-text-2">
          Every term you will see on Sporty Stocks, in plain English.
        </p>

        <nav
          aria-label="Categories"
          className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold"
        >
          {categories.map(([key, category]) => (
            <a
              key={key}
              href={`#${key}`}
              className="inline-flex min-h-11 items-center text-text-2 hover:text-foreground"
            >
              {category.label}
            </a>
          ))}
        </nav>

        {categories.map(([key, category]) => {
          const categoryTerms = sortedTerms.filter((t) => t.category === key)
          if (categoryTerms.length === 0) return null
          return (
            <section key={key} id={key} className="mt-14 scroll-mt-20">
              <h2 className="text-2xl font-extrabold tracking-[-0.045em]">
                {category.label}
              </h2>
              <ul className="mt-4 divide-y divide-border border-y border-border">
                {categoryTerms.map((term) => (
                  <li key={term.slug}>
                    <Link
                      href={`/glossary/${term.slug}`}
                      className="group block py-4"
                    >
                      <span className="font-semibold group-hover:underline group-hover:underline-offset-4">
                        {term.term}
                      </span>
                      <span className="mt-1 block text-text-2">
                        {term.shortDefinition}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}

        <PageCta title="Now try it.">
          Back teams across all major sports in the app. Start with 1,000 Sporty
          Coins, play money with no cash value.
        </PageCta>
      </main>
      <LandingFooter />
    </>
  )
}

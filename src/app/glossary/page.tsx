import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ArrowLeft, BookOpen } from 'lucide-react'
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

      <div className="container mx-auto max-w-6xl px-4 py-12">
        <div className="mb-6">
          <Button asChild variant="ghost" size="sm">
            <Link href="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Home
            </Link>
          </Button>
        </div>

        <div className="mb-8">
          <div className="flex items-center gap-2 text-primary mb-2">
            <BookOpen className="h-5 w-5" />
            <span className="text-sm font-medium">Educational Resource</span>
          </div>
          <h1 className="text-3xl font-bold mb-2">
            Sports Stock Market Glossary
          </h1>
          <p className="text-muted-foreground">
            Learn the key terms and concepts used in sports stock trading.
            Whether you are new to trading or want to sharpen your knowledge,
            this glossary covers everything you need to know.
          </p>
        </div>

        {/* Category Filters */}
        <div className="flex flex-wrap gap-2 mb-8">
          {categories.map(([key, category]) => {
            const count = glossaryTerms.filter((t) => t.category === key).length
            return (
              <a
                key={key}
                href={`#${key}`}
                className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {category.label}
                <span className="text-xs opacity-60">({count})</span>
              </a>
            )
          })}
        </div>

        {/* Terms by Category */}
        {categories.map(([key, category]) => {
          const categoryTerms = sortedTerms.filter((t) => t.category === key)
          if (categoryTerms.length === 0) return null
          return (
            <section key={key} id={key} className="mb-10">
              <h2 className="text-xl font-bold mb-1">{category.label}</h2>
              <p className="text-sm text-muted-foreground mb-4">
                {category.description}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {categoryTerms.map((term) => (
                  <Link key={term.slug} href={`/glossary/${term.slug}`}>
                    <Card className="hover:bg-muted/50 transition-colors h-full">
                      <CardContent className="p-4">
                        <h3 className="font-semibold mb-1">{term.term}</h3>
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {term.shortDefinition}
                        </p>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </section>
          )
        })}

        {/* All Terms A-Z */}
        <section className="mb-10">
          <h2 className="text-xl font-bold mb-4">All Terms (A-Z)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {sortedTerms.map((term) => (
              <Link
                key={term.slug}
                href={`/glossary/${term.slug}`}
                className="flex items-center gap-2 rounded-lg border p-3 text-sm hover:bg-muted/50 transition-colors"
              >
                <span className="font-medium">{term.term}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* CTA */}
        <Card className="text-center p-8">
          <h2 className="text-2xl font-bold mb-4">
            Put Your Knowledge to Work
          </h2>
          <p className="text-muted-foreground mb-6">
            Now that you know the terms, start trading on the sports stock
            market. Get $10,000 in play money and trade NFL, NHL, and NBA team
            shares.
          </p>
          <div className="flex gap-4 justify-center flex-wrap">
            <Button asChild size="lg">
              <Link href="/sign-up">Start Trading Free</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/how-to-play">How to Play</Link>
            </Button>
          </div>
        </Card>
      </div>
    </>
  )
}

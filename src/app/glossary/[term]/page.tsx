import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, BookOpen } from 'lucide-react'
import type { Metadata } from 'next'
import {
  glossaryTerms,
  getGlossaryTermBySlug,
  glossaryCategories,
} from '@/lib/data/glossary-terms'

interface GlossaryTermPageProps {
  params: Promise<{ term: string }>
}

export function generateStaticParams() {
  return glossaryTerms.map((term) => ({
    term: term.slug,
  }))
}

export async function generateMetadata({
  params,
}: GlossaryTermPageProps): Promise<Metadata> {
  const { term: slug } = await params
  const term = getGlossaryTermBySlug(slug)

  if (!term) {
    return { title: 'Term Not Found' }
  }

  return {
    title: term.seoTitle,
    description: term.seoDescription,
    keywords: term.keywords,
    alternates: {
      canonical: `https://sportystocks.com/glossary/${term.slug}`,
    },
    openGraph: {
      title: term.seoTitle,
      description: term.seoDescription,
      url: `https://sportystocks.com/glossary/${term.slug}`,
      images: [
        {
          url: '/assets/meta-img.png',
          width: 1200,
          height: 630,
          alt: `${term.term} - Sports Stock Market Glossary`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: term.seoTitle,
      description: term.seoDescription,
      images: ['/assets/meta-img.png'],
    },
  }
}

export default async function GlossaryTermPage({
  params,
}: GlossaryTermPageProps) {
  const { term: slug } = await params
  const term = getGlossaryTermBySlug(slug)

  if (!term) {
    notFound()
  }

  const categoryInfo = glossaryCategories[term.category]
  const relatedTerms = term.relatedTerms
    .map((slug) => getGlossaryTermBySlug(slug))
    .filter(Boolean)

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'DefinedTerm',
        name: term.term,
        description: term.fullDefinition,
        inDefinedTermSet: {
          '@type': 'DefinedTermSet',
          name: 'Sports Stock Market Glossary',
          url: 'https://sportystocks.com/glossary',
        },
      },
      ...(term.faq.length > 0
        ? [
            {
              '@type': 'FAQPage',
              mainEntity: term.faq.map((faq) => ({
                '@type': 'Question',
                name: faq.question,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: faq.answer,
                },
              })),
            },
          ]
        : []),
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
          {
            '@type': 'ListItem',
            position: 3,
            name: term.term,
            item: `https://sportystocks.com/glossary/${term.slug}`,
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

      <div className="container mx-auto max-w-4xl px-4 py-12">
        <div className="mb-6">
          <Button asChild variant="ghost" size="sm">
            <Link href="/glossary">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Glossary
            </Link>
          </Button>
        </div>

        <Card className="mb-8">
          <CardHeader>
            <div className="flex items-center gap-2 text-primary mb-2">
              <BookOpen className="h-4 w-4" />
              <span className="text-sm font-medium">{categoryInfo.label}</span>
            </div>
            <CardTitle className="text-3xl">{term.term}</CardTitle>
            <p className="text-lg text-muted-foreground">
              {term.shortDefinition}
            </p>
          </CardHeader>
          <CardContent className="space-y-8">
            {/* Full Definition */}
            <section>
              <h2 className="text-xl font-semibold mb-3">Definition</h2>
              <p className="text-muted-foreground">{term.fullDefinition}</p>
            </section>

            {/* Sporty Stocks Context */}
            <section className="rounded-lg bg-primary/5 border border-primary/20 p-6">
              <h2 className="text-xl font-semibold mb-3">
                How This Works on Sporty Stocks
              </h2>
              <p className="text-muted-foreground">
                {term.sportyStocksContext}
              </p>
            </section>

            {/* Example */}
            <section>
              <h2 className="text-xl font-semibold mb-3">Example</h2>
              <div className="rounded-lg border bg-card p-4">
                <p className="text-muted-foreground">{term.example}</p>
              </div>
            </section>

            {/* FAQ */}
            {term.faq.length > 0 && (
              <section>
                <h2 className="text-xl font-semibold mb-4">
                  Frequently Asked Questions
                </h2>
                <div className="space-y-4">
                  {term.faq.map((faq, index) => (
                    <div key={index} className="rounded-lg border p-4">
                      <h3 className="font-semibold mb-2">{faq.question}</h3>
                      <p className="text-sm text-muted-foreground">
                        {faq.answer}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Related Terms */}
            {relatedTerms.length > 0 && (
              <section>
                <h2 className="text-xl font-semibold mb-4">Related Terms</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {relatedTerms.map((related) => (
                    <Link
                      key={related!.slug}
                      href={`/glossary/${related!.slug}`}
                    >
                      <div className="rounded-lg border p-3 hover:bg-muted/50 transition-colors">
                        <p className="font-medium text-sm">{related!.term}</p>
                        <p className="text-xs text-muted-foreground line-clamp-1">
                          {related!.shortDefinition}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* CTA */}
            <section className="text-center rounded-lg border bg-card p-8">
              <h2 className="text-2xl font-bold mb-4">
                Start Trading on the Sports Stock Market
              </h2>
              <p className="text-muted-foreground mb-6">
                Put your knowledge into practice. Get $10,000 in play money and
                trade NFL, NHL, and NBA team shares.
              </p>
              <div className="flex gap-4 justify-center flex-wrap">
                <Button asChild size="lg">
                  <Link href="/sign-up">Start Trading Free</Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href="/how-to-play">How to Play</Link>
                </Button>
              </div>
            </section>
          </CardContent>
        </Card>
      </div>
    </>
  )
}

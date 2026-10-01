import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { LandingFooter } from '@/components/landing-footer'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { SiteHeader } from '@/components/marketing/site-header'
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
    .filter((t): t is NonNullable<typeof t> => Boolean(t))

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

      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl px-6 py-12">
        <div className="mb-6">
          <Link
            href="/glossary"
            className="-ml-3 inline-flex h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-text-2 hover:bg-surface hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Glossary
          </Link>
        </div>

        <header className="mb-10">
          <p className="mb-3 font-mono text-xs uppercase tracking-[0.12em] text-text-3">
            {categoryInfo.label}
          </p>
          <h1 className="mb-3 text-4xl font-extrabold tracking-[-0.045em]">
            {term.term}
          </h1>
          <p className="text-lg text-text-2">{term.shortDefinition}</p>
        </header>

        <div className="space-y-10">
          {/* Full Definition */}
          <section>
            <h2 className="mb-3 text-2xl font-extrabold tracking-[-0.045em]">
              Definition
            </h2>
            <p className="text-text-2">{term.fullDefinition}</p>
          </section>

          {/* Sporty Stocks Context */}
          <section className="rounded-xl bg-surface p-6">
            <h2 className="mb-3 text-2xl font-extrabold tracking-[-0.045em]">
              How This Works on Sporty Stocks
            </h2>
            <p className="text-text-2">{term.sportyStocksContext}</p>
          </section>

          {/* Example */}
          <section>
            <h2 className="mb-3 text-2xl font-extrabold tracking-[-0.045em]">
              Example
            </h2>
            <div className="rounded-xl bg-surface p-5">
              <p className="text-text-2">{term.example}</p>
            </div>
          </section>

          {/* FAQ */}
          {term.faq.length > 0 && (
            <section>
              <h2 className="mb-4 text-2xl font-extrabold tracking-[-0.045em]">
                Frequently Asked Questions
              </h2>
              <div className="space-y-3">
                {term.faq.map((faq) => (
                  <div key={faq.question} className="rounded-xl bg-surface p-5">
                    <h3 className="mb-2 font-semibold">{faq.question}</h3>
                    <p className="text-sm text-text-2">{faq.answer}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Related Terms */}
          {relatedTerms.length > 0 && (
            <section>
              <h2 className="mb-4 text-2xl font-extrabold tracking-[-0.045em]">
                Related Terms
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {relatedTerms.map((related) => (
                  <Link
                    key={related.slug}
                    href={`/glossary/${related.slug}`}
                    className="rounded-md bg-surface p-3 transition-colors hover:bg-border"
                  >
                    <p className="text-sm font-semibold">{related.term}</p>
                    <p className="line-clamp-1 text-xs text-text-2">
                      {related.shortDefinition}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* CTA */}
          <section className="dark rounded-xl bg-background p-8 text-center text-foreground">
            <h2 className="mb-3 text-3xl font-extrabold tracking-[-0.045em]">
              Now play it.
            </h2>
            <p className="mb-6 text-text-2">
              Back NFL, NHL, NBA and MLB teams in the app. Start with 1,000
              Sporty Coins, free play money with no cash value.
            </p>
            <GetAppButtons inverted className="justify-center" />
            <Link
              href="/how-to-play"
              className="mt-4 inline-flex h-11 items-center px-3 text-sm font-semibold text-text-2 hover:text-foreground"
            >
              How to play
            </Link>
          </section>
        </div>
      </main>
      <LandingFooter />
    </>
  )
}

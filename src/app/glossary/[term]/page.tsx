import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { LandingFooter } from '@/components/landing-footer'
import { PageCta } from '@/components/marketing/page-cta'
import { SiteHeader } from '@/components/marketing/site-header'
import type { Metadata } from 'next'
import { glossaryTerms, getGlossaryTermBySlug } from '@/lib/data/glossary-terms'

const h2 = 'mt-12 text-2xl font-extrabold tracking-[-0.045em]'
const h2Small = 'text-sm font-semibold text-text-3'
const p = 'mt-6 text-lg leading-relaxed text-text-2'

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
      <main className="mx-auto w-full max-w-2xl px-6 py-12 md:py-16">
        <Link
          href="/glossary"
          className="-ml-3 inline-flex h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-text-2 hover:bg-surface hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Glossary
        </Link>

        <article className="mt-6">
          <h1 className="text-4xl font-extrabold tracking-[-0.045em] md:text-5xl">
            {term.term}
          </h1>
          <p className="mt-4 text-xl leading-relaxed text-text-2">
            {term.shortDefinition}
          </p>

          <p className={p}>{term.fullDefinition}</p>

          <h2 className={h2}>On Sporty Stocks</h2>
          <p className={p}>{term.sportyStocksContext}</p>

          <h2 className={h2}>Example</h2>
          <p className="mt-4 border-l-2 border-border pl-5 text-lg leading-relaxed text-text-2">
            {term.example}
          </p>

          {term.faq.length > 0 && (
            <>
              <h2 className={h2}>Questions</h2>
              {term.faq.map((faq) => (
                <div key={faq.question} className="mt-6">
                  <h3 className="text-lg font-semibold">{faq.question}</h3>
                  <p className="mt-2 text-lg leading-relaxed text-text-2">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </>
          )}
        </article>

        {relatedTerms.length > 0 && (
          <nav aria-labelledby="related-terms" className="mt-14">
            <h2 id="related-terms" className={h2Small}>
              Related terms
            </h2>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
              {relatedTerms.map((related) => (
                <li key={related.slug}>
                  <Link
                    href={`/glossary/${related.slug}`}
                    className="inline-flex min-h-11 items-center text-foreground underline underline-offset-4"
                  >
                    {related.term}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <PageCta title="Now try it.">
          Back teams across all major sports in the app. Start with 1,000 Sporty
          Coins, play money with no cash value.
        </PageCta>
      </main>
      <LandingFooter />
    </>
  )
}

import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import type { Metadata } from 'next'
import { LandingFooter } from '@/components/landing-footer'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { SiteHeader } from '@/components/marketing/site-header'
import { sportTag } from '../teams/sports'
import { COMPARE_SPORTS } from './sports'

const description =
  'Compare team stocks side by side across all major sports. Share prices and championship odds, head to head.'

export const metadata: Metadata = {
  title: 'Compare Sports Stocks - Teams Head to Head',
  description,
  keywords: [
    'compare sports stocks',
    'team comparison',
    'championship odds comparison',
    'sports stock market',
  ],
  alternates: {
    canonical: 'https://sportystocks.com/compare',
  },
  openGraph: {
    title: 'Compare Sports Stocks | Sporty Stocks',
    description,
    url: 'https://sportystocks.com/compare',
    images: [
      {
        url: '/assets/meta-img.png',
        width: 1200,
        height: 630,
        alt: 'Compare Sports Stocks - Sporty Stocks',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Compare Sports Stocks | Sporty Stocks',
    description,
    images: ['/assets/meta-img.png'],
  },
}

export default function ComparePage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        name: 'Compare Sports Stocks',
        description,
        url: 'https://sportystocks.com/compare',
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
            name: 'Compare',
            item: 'https://sportystocks.com/compare',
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
        <h1 className="mb-2 text-4xl font-extrabold tracking-[-0.045em]">
          Compare sports stocks
        </h1>
        <p className="mb-8 max-w-2xl text-text-2">
          Put any two teams side by side. Each price follows the team&apos;s
          championship odds, and every share pays 100 SC if they win it all.
        </p>

        <ul className="mb-12 divide-y divide-border border-y border-border">
          {COMPARE_SPORTS.map((page) => (
            <li key={page.slug}>
              <Link
                href={`/compare/${page.slug}`}
                className="-mx-3 flex min-h-16 items-center justify-between rounded-lg px-3 text-lg font-semibold transition-colors hover:bg-surface"
              >
                {sportTag(page)}
                <ChevronRight
                  className="size-5 text-text-3"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>

        <section className="text-center">
          <h2 className="mb-3 text-3xl font-extrabold tracking-[-0.045em]">
            Pick a side.
          </h2>
          <p className="mb-6 text-text-2">
            Back your teams in the app with 1,000 Sporty Coins. Free play money,
            no cash value.
          </p>
          <GetAppButtons className="justify-center" />
        </section>
      </main>
      <LandingFooter />
    </>
  )
}

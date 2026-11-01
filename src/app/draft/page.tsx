import type { Metadata } from 'next'

import { LandingFooter } from '@/components/landing-footer'
import { SiteHeader } from '@/components/marketing/site-header'

import { DraftAppCta } from './app-cta'
import { DraftGame } from './draft-game'

export const metadata: Metadata = {
  title: 'Daily Draft - Pick Five Teams, Beat the Day',
  description:
    'A new sports draft every day. Five quick spins, one team from each, scored on 24 hours of live price moves. Play in your browser, no account needed.',
  alternates: {
    canonical: 'https://sportystocks.com/draft',
  },
  openGraph: {
    title: 'Daily Draft | Sporty Stocks',
    description:
      'Five spins, one team from each, scored on the next 24 hours of price moves. A new draft every day.',
    url: 'https://sportystocks.com/draft',
    images: [
      {
        url: '/assets/meta-img.png',
        width: 1200,
        height: 630,
        alt: 'Sporty Stocks Daily Draft',
      },
    ],
  },
  // A page's own openGraph replaces the root's entirely, so the image and the
  // Twitter card are restated here.
  twitter: {
    card: 'summary_large_image',
    title: 'Daily Draft | Sporty Stocks',
    description:
      'Five spins, one team from each, scored on the next 24 hours of price moves. A new draft every day.',
    images: ['/assets/meta-img.png'],
  },
}

const RULES = [
  'Each spin shows three teams from one sport: a favorite, a middle team and a long shot.',
  'Pick one. Its price is locked in the moment you tap.',
  'After 24 hours, your score is the average move of your five teams.',
]

export default function DraftPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-10 px-6 py-16 md:py-24">
        <div className="flex flex-col gap-4">
          <p className="font-mono text-xs uppercase tracking-[0.12em] text-text-3">
            Daily Draft
          </p>
          <h1 className="text-4xl font-extrabold leading-tight tracking-[-0.045em] md:text-6xl">
            Five spins. Five teams. One day.
          </h1>
          <p className="text-lg text-text-2">
            A new draft every day at midnight Eastern. See how your picks stack
            up against everyone else’s.
          </p>
        </div>
        <DraftGame />
        <ol className="grid gap-4 sm:grid-cols-3">
          {RULES.map((rule, i) => (
            <li key={rule} className="text-sm leading-relaxed text-text-2">
              <span className="mb-2 block font-mono text-xs text-text-3">
                0{i + 1}
              </span>
              {rule}
            </li>
          ))}
        </ol>
        <DraftAppCta from="play" />
      </main>
      <LandingFooter />
    </>
  )
}

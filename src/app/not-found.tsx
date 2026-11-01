import type { Metadata } from 'next'
import Link from 'next/link'

import { LandingFooter } from '@/components/landing-footer'
import { PageCta } from '@/components/marketing/page-cta'
import { SiteHeader } from '@/components/marketing/site-header'

// Next.js adds noindex to every 404 itself.
export const metadata: Metadata = {
  title: 'Page not found',
}

const links = [
  { href: '/teams', label: 'Team prices' },
  { href: '/how-to-play', label: 'How to play' },
  { href: '/glossary', label: 'Glossary' },
]

// Mistyped and retired links land here with a real 404, and a way back in.
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl px-6 py-16 md:py-24">
        <h1 className="text-4xl font-extrabold tracking-[-0.045em] md:text-5xl">
          This page isn&apos;t here.
        </h1>
        <p className="mt-4 text-lg text-text-2">
          The link may be old or mistyped. Try one of these instead.
        </p>
        <ul className="mt-8 flex flex-wrap gap-3">
          {links.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                className="inline-flex h-11 items-center rounded-lg bg-surface px-4 font-semibold hover:opacity-90"
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <PageCta title="Trade your teams.">
          Get the free app and build your portfolio.
        </PageCta>
      </main>
      <LandingFooter />
    </>
  )
}

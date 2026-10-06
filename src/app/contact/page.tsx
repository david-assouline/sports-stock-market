import type { Metadata } from 'next'

import { LandingFooter } from '@/components/landing-footer'
import { SiteHeader } from '@/components/marketing/site-header'

export const metadata: Metadata = {
  title: 'Contact Sporty Stocks',
  description:
    'Get in touch with the Sporty Stocks team about the app, your account or partnerships.',
  alternates: { canonical: 'https://sportystocks.com/contact' },
}

export default function ContactPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl px-6 py-16 md:py-24">
        <h1 className="text-4xl font-extrabold tracking-[-0.045em] md:text-5xl">
          Talk to us.
        </h1>
        <p className="mt-6 text-lg text-text-2">
          Questions, feedback or ideas for the game? We read every message.
        </p>

        <p className="mt-10 text-lg">
          <a
            href="mailto:support@sportystocks.com"
            className="break-all font-semibold text-foreground underline underline-offset-4"
          >
            support@sportystocks.com
          </a>
        </p>

        <p className="mt-6 text-sm text-text-3">
          We usually reply within 24 to 48 hours on business days.
        </p>
      </main>
      <LandingFooter />
    </>
  )
}

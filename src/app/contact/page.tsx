import { Mail } from 'lucide-react'
import type { Metadata } from 'next'

import { LandingFooter } from '@/components/landing-footer'
import { SiteHeader } from '@/components/marketing/site-header'

export const metadata: Metadata = {
  title: 'Contact Us - Sporty Stocks',
  description: 'Get in touch with the Sporty Stocks team',
}

export default function ContactPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl px-6 py-16 md:py-24">
        <p className="font-mono text-xs uppercase tracking-[0.12em] text-text-3">
          Contact
        </p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-[-0.045em] md:text-5xl">
          Talk to us.
        </h1>
        <p className="mt-6 text-lg text-text-2">
          Questions, feedback or ideas for the game? We read every message.
        </p>

        <div className="mt-10 flex items-center gap-4 rounded-xl bg-surface p-6">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-background">
            <Mail className="h-5 w-5 text-foreground" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="font-bold">Email us</p>
            <a
              href="mailto:support@sportystocks.com"
              className="break-all text-foreground underline underline-offset-4"
            >
              support@sportystocks.com
            </a>
          </div>
        </div>

        <p className="mt-6 text-sm text-text-3">
          We usually reply within 24 to 48 hours on business days.
        </p>
      </main>
      <LandingFooter />
    </>
  )
}

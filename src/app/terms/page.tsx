import type { Metadata } from 'next'

import { LandingFooter } from '@/components/landing-footer'
import { SiteHeader } from '@/components/marketing/site-header'

export const metadata: Metadata = {
  title: 'Terms of Service',
  description:
    'Terms of service for Sporty Stocks, the free sports stock market game.',
  alternates: { canonical: 'https://sportystocks.com/terms' },
}

const h2 = 'text-xl font-extrabold tracking-[-0.045em]'
const list = 'mt-3 list-disc space-y-1.5 pl-5 text-text-2'

export default function TermsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl px-6 py-16 md:py-24">
        <h1 className="text-4xl font-extrabold tracking-[-0.045em] md:text-5xl">
          Terms of Service
        </h1>
        <p className="mt-4 text-sm text-text-3">
          Last updated: October 4, 2026
        </p>

        <div className="mt-12 space-y-10">
          <section>
            <h2 className={h2}>Acceptance of Terms</h2>
            <p className="mt-3 text-text-2">
              By accessing and using Sporty Stocks, you accept and agree to be
              bound by these Terms of Service. If you do not agree, please do
              not use our service.
            </p>
          </section>

          <section>
            <h2 className={h2}>Sporty Coins Only</h2>
            <p className="mt-3 text-text-2">
              Sporty Stocks is a sports based stock market game that uses only
              Sporty Coins (SC), a currency with no cash value. All trades,
              shares, and payouts have no real monetary value. This is not
              gambling.
            </p>
          </section>

          <section>
            <h2 className={h2}>User Accounts</h2>
            <p className="mt-3 text-text-2">When creating an account:</p>
            <ul className={list}>
              <li>You must provide accurate information</li>
              <li>You are responsible for maintaining account security</li>
              <li>One account per person is permitted</li>
              <li>We reserve the right to suspend or terminate accounts</li>
            </ul>
          </section>

          <section>
            <h2 className={h2}>Acceptable Use</h2>
            <p className="mt-3 text-text-2">You agree not to:</p>
            <ul className={list}>
              <li>Cheat, exploit bugs, or manipulate the game</li>
              <li>Use bots or automated tools</li>
              <li>Harass or abuse other users</li>
              <li>
                Choose a username that is offensive, hateful, sexual or
                impersonates someone
              </li>
              <li>Violate any applicable laws or regulations</li>
            </ul>
            <p className="mt-3 text-text-2">
              We have zero tolerance for objectionable content or abusive
              players. You can block or report any player from their profile. We
              review reports within 24 hours and may change offending usernames
              or remove accounts without notice.
            </p>
          </section>

          <section>
            <h2 className={h2}>Intellectual Property</h2>
            <p className="mt-3 text-text-2">
              All content, features, and functionality of Sporty Stocks are
              owned by us and protected by intellectual property laws. Team and
              league names and logos are trademarks of their respective owners.
            </p>
          </section>

          <section>
            <h2 className={h2}>Disclaimers</h2>
            <p className="mt-3 text-text-2">
              The service is provided &quot;as is&quot; without warranties of
              any kind. We do not guarantee uninterrupted or error-free service.
              Game mechanics, prices, and features may change at any time.
            </p>
          </section>

          <section>
            <h2 className={h2}>Limitation of Liability</h2>
            <p className="mt-3 text-text-2">
              We are not liable for any damages arising from your use of the
              service, including lost Sporty Coins (SC), game progress, or data.
            </p>
          </section>

          <section>
            <h2 className={h2}>Changes to Terms</h2>
            <p className="mt-3 text-text-2">
              We reserve the right to modify these terms at any time. Continued
              use of the service after changes constitutes acceptance of the new
              terms.
            </p>
          </section>

          <section>
            <h2 className={h2}>Contact</h2>
            <p className="mt-3 text-text-2">
              Questions about these terms? Contact us at{' '}
              <a
                href="mailto:support@sportystocks.com"
                className="text-foreground underline underline-offset-4"
              >
                support@sportystocks.com
              </a>
              .
            </p>
          </section>
        </div>
      </main>
      <LandingFooter />
    </>
  )
}

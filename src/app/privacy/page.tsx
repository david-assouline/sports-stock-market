import Link from 'next/link'
import type { Metadata } from 'next'

import { LandingFooter } from '@/components/landing-footer'
import { SiteHeader } from '@/components/marketing/site-header'

export const metadata: Metadata = {
  title: 'Privacy Policy - Sporty Stocks',
  description: 'Privacy policy for Sporty Stocks sports based stock market',
}

const h2 = 'text-xl font-extrabold tracking-[-0.045em]'
const list = 'mt-3 list-disc space-y-1.5 pl-5 text-text-2'
const link = 'text-foreground underline underline-offset-4'

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl px-6 py-16 md:py-24">
        <p className="font-mono text-xs uppercase tracking-[0.12em] text-text-3">
          Legal
        </p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-[-0.045em] md:text-5xl">
          Privacy Policy
        </h1>
        <p className="mt-4 text-sm text-text-3">
          Last updated: October 1, 2026
        </p>

        <div className="mt-12 space-y-10">
          <section>
            <h2 className={h2}>Introduction</h2>
            <p className="mt-3 text-text-2">
              This privacy policy outlines how Sporty Stocks collects, uses, and
              protects your personal information when you use our sports based
              stock market game.
            </p>
          </section>

          <section>
            <h2 className={h2}>Information We Collect</h2>
            <p className="mt-3 text-text-2">We may collect:</p>
            <ul className={list}>
              <li>Account information (email, username)</li>
              <li>Game activity and statistics</li>
              <li>Device and browser information</li>
              <li>Usage data and analytics</li>
            </ul>
          </section>

          <section>
            <h2 className={h2}>How We Use Your Information</h2>
            <p className="mt-3 text-text-2">Your information is used to:</p>
            <ul className={list}>
              <li>Provide and improve the game experience</li>
              <li>Maintain your account and game progress</li>
              <li>Send important updates and notifications</li>
              <li>Analyze usage patterns to enhance features</li>
            </ul>
          </section>

          <section>
            <h2 className={h2}>Play Money Game</h2>
            <p className="mt-3 text-text-2">
              Sporty Stocks is a fantasy game that uses only Sporty Coins (SC),
              a play-money currency with no cash value. No real money
              transactions occur on our platform. All trades and payouts are in
              Sporty Coins.
            </p>
          </section>

          <section>
            <h2 className={h2}>Data Security</h2>
            <p className="mt-3 text-text-2">
              We implement appropriate security measures to protect your
              personal information. However, no method of transmission over the
              internet is 100% secure.
            </p>
          </section>

          <section>
            <h2 className={h2}>Your Rights</h2>
            <p className="mt-3 text-text-2">You have the right to:</p>
            <ul className={list}>
              <li>Access your personal data</li>
              <li>Correct inaccurate data</li>
              <li>Request deletion of your data</li>
              <li>Export your data</li>
            </ul>
            <p className="mt-3 text-text-2">
              To delete your account and all associated data, visit the{' '}
              <Link href="/delete-account" className={link}>
                account deletion page
              </Link>
              .
            </p>
          </section>

          <section>
            <h2 className={h2}>Contact Us</h2>
            <p className="mt-3 text-text-2">
              If you have questions about this privacy policy, please contact us
              at{' '}
              <a href="mailto:support@sportystocks.com" className={link}>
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

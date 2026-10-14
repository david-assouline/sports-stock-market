import Link from 'next/link'
import type { Metadata } from 'next'

import { LandingFooter } from '@/components/landing-footer'
import { SiteHeader } from '@/components/marketing/site-header'

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'How Sporty Stocks collects, uses and protects your data in the sports stock market game.',
  alternates: { canonical: 'https://sportystocks.com/privacy' },
}

const h2 = 'text-xl font-extrabold tracking-[-0.045em]'
const list = 'mt-3 list-disc space-y-1.5 pl-5 text-text-2'
const link = 'text-foreground underline underline-offset-4'

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl px-6 py-16 md:py-24">
        <h1 className="text-4xl font-extrabold tracking-[-0.045em] md:text-5xl">
          Privacy Policy
        </h1>
        <p className="mt-4 text-sm text-text-3">
          Last updated: October 5, 2026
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
            <h2 className={h2}>Analytics</h2>
            <p className="mt-3 text-text-2">
              We use Google Analytics on our website and Google Analytics for
              Firebase in our iOS and Android apps to understand usage and
              improve Sporty Stocks. Google processes usage events, app
              installation identifiers, device information and approximate
              location derived from network information. App events include
              screen views, sign-ups and sign-ins, onboarding, your choice of
              favorite team, completed trades (team, sport, number of shares and
              a coarse Sporty Coin range), invites shared and accepted, share
              cards and game rewards earned.
            </p>
            <p className="mt-3 text-text-2">
              Our custom app events do not include your email, username, account
              ID, password, authentication tokens, invite codes or exact
              balances. We disable advertising identifier collection and
              personalized advertising in the mobile Analytics configuration.
              Learn more in{' '}
              <a href="https://policies.google.com/privacy" className={link}>
                Google’s privacy policy
              </a>
              .
            </p>
          </section>

          <section>
            <h2 className={h2}>Crash diagnostics</h2>
            <p className="mt-3 text-text-2">
              Our iOS and Android apps use Firebase Crashlytics to diagnose
              crashes and improve reliability. Google processes crash stack
              traces, technical error details, app version, device and operating
              system information, and installation identifiers. When you are
              signed in, crash reports carry your internal account ID (a random
              identifier) so we can investigate problems with your account. We
              do not attach your email, username or portfolio balances to crash
              reports. Our screen context uses fixed screen names rather than
              links containing account information.
            </p>
          </section>

          <section>
            <h2 className={h2}>Install measurement</h2>
            <p className="mt-3 text-text-2">
              Our iOS and Android apps include the AppsFlyer SDK so we can
              measure installs from our ads, including ads shown through
              AppLovin. AppsFlyer receives app install and app open events, plus
              a signal when you create an account, sign in or make your first
              trade. It does not receive your name, email, username or balances.
              It receives device information, the IP address and, on Android,
              the advertising ID. You can reset or delete the advertising ID in
              your device’s Google settings. On iOS, the app asks for permission
              before it can use your device’s advertising identifier; if you
              decline, installs are only measured through Apple’s anonymous
              SKAdNetwork. You can change this any time in Settings → Privacy
              &amp; Security → Tracking. Learn more in{' '}
              <a
                href="https://www.appsflyer.com/legal/privacy-policy/"
                className={link}
              >
                AppsFlyer’s privacy policy
              </a>
              .
            </p>
          </section>

          <section>
            <h2 className={h2}>Sporty Coins</h2>
            <p className="mt-3 text-text-2">
              Sporty Stocks is a fantasy game that uses only Sporty Coins (SC),
              a currency with no cash value. All trades and payouts are in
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

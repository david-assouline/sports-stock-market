import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Delete your account',
  description:
    'How to delete your Sporty Stocks account and the data that is removed.',
  alternates: { canonical: 'https://sportystocks.com/delete-account' },
}

const SUPPORT_EMAIL = 'support@sportystocks.com'

// Linked from the Google Play listing ("Delete account URL") and the App Store
// privacy details. In-app deletion lives in Profile → Delete account.
export default function DeleteAccountPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <Link
        href="/"
        aria-label="Sporty Stocks home"
        className="inline-flex items-center gap-2.5"
      >
        <Image src="/assets/green-logo.svg" alt="" width={32} height={32} />
        <span className="text-lg font-bold tracking-tight">Sporty Stocks</span>
      </Link>

      <h1 className="mt-10 text-4xl font-extrabold tracking-tight">
        Delete your account
      </h1>
      <p className="mt-4 text-lg text-muted-foreground">
        You can delete your Sporty Stocks account and its data at any time.
        Deletion is permanent and can&apos;t be undone. Sporty Coins are play
        money with no cash value, so nothing is refunded.
      </p>

      <section className="mt-10 space-y-3">
        <h2 className="text-xl font-bold">Delete it in the app</h2>
        <ol className="list-decimal space-y-2 pl-5 text-muted-foreground">
          <li>Open Sporty Stocks and sign in.</li>
          <li>
            Go to <strong className="text-foreground">Profile</strong> and tap{' '}
            <strong className="text-foreground">Delete account</strong>.
          </li>
          <li>Confirm. Your account and data are deleted right away.</li>
        </ol>
      </section>

      <section className="mt-10 space-y-3">
        <h2 className="text-xl font-bold">Can&apos;t use the app?</h2>
        <p className="text-muted-foreground">
          Email{' '}
          <a
            className="font-semibold text-foreground underline underline-offset-4"
            href={`mailto:${SUPPORT_EMAIL}?subject=Delete%20my%20Sporty%20Stocks%20account`}
          >
            {SUPPORT_EMAIL}
          </a>{' '}
          from the address you signed up with and ask us to delete your account.
          We&apos;ll confirm and complete it within 30 days.
        </p>
      </section>

      <section className="mt-10 space-y-3">
        <h2 className="text-xl font-bold">What gets deleted</h2>
        <ul className="list-disc space-y-2 pl-5 text-muted-foreground">
          <li>Your sign-in account and email address</li>
          <li>Your profile: username, settings and Sporty Coins balance</li>
          <li>Your holdings, trade history and portfolio history</li>
          <li>Your leaderboard position, followers and referral invitations</li>
        </ul>
      </section>

      <section className="mt-10 space-y-3">
        <h2 className="text-xl font-bold">What we keep</h2>
        <ul className="list-disc space-y-2 pl-5 text-muted-foreground">
          <li>
            Feedback you sent us, with your account link removed so it no longer
            identifies you.
          </li>
          <li>
            If you redeemed a prize, the shipping record for that order, only as
            long as needed to deliver it and meet legal requirements.
          </li>
        </ul>
      </section>
    </main>
  )
}

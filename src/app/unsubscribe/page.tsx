import type { Metadata } from 'next'

import { LandingFooter } from '@/components/landing-footer'
import { SiteHeader } from '@/components/marketing/site-header'
import {
  unsubscribeSecret,
  verifiedInviteOptOut,
  verifiedUnsubscribeUser,
} from '@/lib/email/unsubscribe-token'

import { confirmUnsubscribe } from './actions'

export const metadata: Metadata = {
  title: 'Unsubscribe',
  description: 'Stop Sporty Stocks emails.',
  robots: { index: false, follow: false },
}

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value

// Linked from the footer of Sporty Stocks emails. Opening the link only asks;
// the button does the unsubscribing, so email link scanners that open every
// URL can't unsubscribe anyone by accident.
export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: SearchParams
}) {
  const params = await searchParams
  const u = first(params.u)
  const i = first(params.i)
  const t = first(params.t)
  const status = first(params.status)
  const doneParam = first(params.done)
  const done = doneParam === '1' || doneParam === 'invite'
  // ?i= comes from an invite email sent to someone who isn't a player yet.
  const invite = i !== undefined || doneParam === 'invite'
  const valid =
    !done &&
    !!(invite
      ? verifiedInviteOptOut({ i, t }, unsubscribeSecret())
      : verifiedUnsubscribeUser({ u, t }, unsubscribeSecret()))

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-xl px-6 py-16 md:py-24">
        {done ? (
          <>
            <h1 className="text-4xl font-extrabold tracking-[-0.045em]">
              You&apos;re unsubscribed
            </h1>
            <p className="mt-4 text-lg text-text-2">
              {invite
                ? 'Nobody can send you a Sporty Stocks invite email again.'
                : 'We won’t send you Sporty Stocks emails anymore. Your account and portfolio are unchanged.'}
            </p>
          </>
        ) : valid ? (
          <>
            <h1 className="text-4xl font-extrabold tracking-[-0.045em]">
              {invite
                ? 'Stop Sporty Stocks invite emails?'
                : 'Unsubscribe from Sporty Stocks emails?'}
            </h1>
            <p className="mt-4 text-lg text-text-2">
              {invite
                ? 'Players won’t be able to email you an invite again.'
                : 'You’ll stop getting emails from us. Your account and portfolio stay as they are.'}
            </p>
            {status === 'error' && (
              <p className="mt-4 text-text-2" role="alert">
                That didn&apos;t go through. Please try again.
              </p>
            )}
            <form action={confirmUnsubscribe} className="mt-8">
              {invite ? (
                <input type="hidden" name="i" value={i} />
              ) : (
                <input type="hidden" name="u" value={u} />
              )}
              <input type="hidden" name="t" value={t} />
              <button
                type="submit"
                className="inline-flex h-12 items-center rounded-lg bg-ink px-6 font-semibold text-on-ink hover:opacity-90"
              >
                Unsubscribe
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className="text-4xl font-extrabold tracking-[-0.045em]">
              This link doesn&apos;t work
            </h1>
            <p className="mt-4 text-lg text-text-2">
              Use the unsubscribe link in the most recent email we sent you, or
              write to{' '}
              <a
                className="font-semibold text-foreground underline underline-offset-4"
                href="mailto:support@sportystocks.com?subject=Unsubscribe"
              >
                support@sportystocks.com
              </a>
              .
            </p>
          </>
        )}
      </main>
      <LandingFooter />
    </>
  )
}

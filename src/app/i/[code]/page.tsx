import type { Metadata } from 'next'

import { Coins } from '@/components/coin'
import { LandingFooter } from '@/components/landing-footer'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { SiteHeader } from '@/components/marketing/site-header'
import { APP_STORE_ID } from '@/lib/config/app-links'
import {
  INVITE_GIFT_SHARES,
  inviteCodeSchema,
  publicUsername,
} from '@/lib/referrals'
import { createAdminClient } from '@/lib/supabase/admin'

import { CopyCodeButton } from './copy-code-button'

interface InvitePageProps {
  params: Promise<{ code: string }>
}

export async function generateMetadata({
  params,
}: InvitePageProps): Promise<Metadata> {
  const { code } = await params
  return {
    title: 'You are invited',
    description: 'Join a friend on Sporty Stocks.',
    robots: { index: false, follow: false },
    // Safari's banner opens the app straight onto this invite.
    other: {
      'apple-itunes-app': `app-id=${APP_STORE_ID}, app-argument=https://sportystocks.com/i/${encodeURIComponent(code)}`,
    },
  }
}

/** Resolves an invite code to the inviter's public username, or null. */
async function findInviter(
  rawCode: string
): Promise<{ code: string; username: string } | null> {
  const parsed = inviteCodeSchema.safeParse(rawCode)
  if (!parsed.success) return null

  const admin = createAdminClient()
  if (!admin) return null

  const { data, error } = await admin
    .from('users')
    .select('username, referral_code')
    .eq('referral_code', parsed.data)
    .maybeSingle()
  if (error) {
    console.error('[INVITE_PAGE] Lookup failed:', error.message)
    return null
  }
  if (!data) return null

  return { code: data.referral_code, username: publicUsername(data.username) }
}

export default async function InvitePage({ params }: InvitePageProps) {
  const { code } = await params
  const invite = await findInviter(code)

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-col items-start gap-6 px-6 py-20 md:py-32">
        {invite ? (
          <>
            <h1 className="text-4xl font-extrabold leading-tight tracking-[-0.045em] md:text-6xl">
              {invite.username} invited you to Sporty Stocks
            </h1>
            <p className="text-lg text-text-2">
              You each get {INVITE_GIFT_SHARES} free shares of a random team
              after your first trade.
            </p>

            <div className="flex w-full flex-wrap items-center gap-4 rounded-xl border border-border bg-surface p-5">
              <span
                className="font-mono text-4xl font-bold tracking-[0.2em] md:text-5xl"
                aria-label={`Invite code ${invite.code.split('').join(' ')}`}
              >
                {invite.code}
              </span>
              <CopyCodeButton code={invite.code} />
            </div>

            <p className="text-text-2">
              Install the app, then enter this code when you create your
              account.
            </p>
            <GetAppButtons />
            <a
              href={`sportystocks://i/${invite.code}`}
              className="text-sm font-semibold text-foreground underline underline-offset-4 hover:opacity-80"
            >
              Already have the app? Open in the app
            </a>
          </>
        ) : (
          <>
            <h1 className="text-4xl font-extrabold leading-tight tracking-[-0.045em] md:text-6xl">
              This invite link doesn&apos;t work
            </h1>
            <p className="text-lg text-text-2">
              The code may be mistyped. Ask your friend to send it again, or get
              the app and start with <Coins value={1000} />.
            </p>
            <GetAppButtons className="mt-2" />
          </>
        )}
      </main>
      <LandingFooter />
    </>
  )
}

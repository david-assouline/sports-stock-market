import type { Metadata } from 'next'

import { Coins } from '@/components/coin'
import { LandingFooter } from '@/components/landing-footer'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { SiteHeader } from '@/components/marketing/site-header'
import { APP_STORE_ID } from '@/lib/config/app-links'
import { INVITE_GIFT_SHARES } from '@/lib/referrals'

import { CopyCodeButton } from './copy-code-button'
import { findGroup, findInviter } from './invite-data'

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
    // Its own block so X uses opengraph-image.tsx, not the site default.
    twitter: {
      card: 'summary_large_image',
      title: 'You are invited',
      description: 'Join a friend on Sporty Stocks.',
    },
    // Safari's banner opens the app straight onto this invite.
    other: {
      'apple-itunes-app': `app-id=${APP_STORE_ID}, app-argument=https://sportystocks.com/i/${encodeURIComponent(code)}`,
    },
  }
}

export default async function InvitePage({ params }: InvitePageProps) {
  const { code } = await params
  const [invite, group] = await Promise.all([
    findInviter(code),
    findGroup(code),
  ])

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-col items-start gap-6 px-6 py-20 md:py-32">
        {group ? (
          <>
            <h1 className="text-4xl font-extrabold leading-tight tracking-[-0.045em] md:text-6xl">
              Join {group.name} on Sporty Stocks
            </h1>
            <p className="text-lg text-text-2">
              A private group of {group.members}{' '}
              {group.members === 1 ? 'player' : 'players'}, ranked by how much
              each portfolio of team stocks grows after joining. Everyone starts
              with <Coins value={1000} />.
            </p>

            <div className="flex w-full flex-wrap items-center gap-4 rounded-xl border border-border bg-surface p-5">
              <span
                className="font-mono text-4xl font-bold tracking-[0.2em] md:text-5xl"
                aria-label={`Group code ${group.code.split('').join(' ')}`}
              >
                {group.code}
              </span>
              <CopyCodeButton code={group.code} />
            </div>

            <p className="text-text-2">
              Install the app and create your account, then open this link again
              on your phone, or enter the code under Ranks, New group.
            </p>
            <GetAppButtons />
            <a
              href={`sportystocks://i/${group.code}`}
              className="text-sm font-semibold text-foreground underline underline-offset-4 hover:opacity-80"
            >
              Already have the app? Open in the app
            </a>
          </>
        ) : invite ? (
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

import Image from 'next/image'
import Link from 'next/link'

import { LandingFooter } from '@/components/landing-footer'
import { TickerBarWrapper } from '@/components/ticker-bar-wrapper'
import { APP_STORE_URL } from '@/lib/config/app-links'

// Public SEO pages. The logged-in app shell (shadcn sidebar) was retired with
// the move to the native app.
export default function TeamsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-4">
        <Link href="/" className="flex items-center gap-2.5">
          <Image src="/assets/green-logo.svg" alt="" width={30} height={30} />
          <span className="text-lg font-bold tracking-tight">
            Sporty Stocks
          </span>
        </Link>
        <a
          href={APP_STORE_URL}
          className="inline-flex h-11 items-center rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
        >
          Get the app
        </a>
      </header>
      <TickerBarWrapper />
      <main className="flex flex-1 flex-col">{children}</main>
      <LandingFooter />
    </div>
  )
}

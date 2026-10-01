import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'

import { APP_STORE_URL, PLAY_STORE_URL } from '@/lib/config/app-links'

export const metadata: Metadata = {
  title: 'Get the app',
  description:
    'Sporty Stocks lives on your phone. Buy shares in your teams with 1,000 Sporty Coins of play money. Free on iOS and Android.',
  alternates: { canonical: 'https://sportystocks.com/app' },
}

export default function GetTheAppPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-start justify-center gap-6 px-6 py-16">
      <Link href="/" aria-label="Sporty Stocks home">
        <Image src="/assets/green-logo.svg" alt="" width={56} height={56} />
      </Link>
      <h1 className="text-5xl font-extrabold leading-none tracking-tight">
        Own your team.
      </h1>
      <p className="text-lg text-muted-foreground">
        Sporty Stocks lives on your phone now. Start with 1,000 Sporty Coins
        (SC) of play money, buy shares in your teams, and collect 100 SC a share
        if they win it all. No real money, ever.
      </p>
      <div className="flex w-full flex-col gap-3 sm:flex-row">
        <a
          href={APP_STORE_URL}
          className="inline-flex h-14 flex-1 items-center justify-center rounded-2xl bg-primary px-6 text-base font-semibold text-primary-foreground"
        >
          Download on the App Store
        </a>
        <a
          href={PLAY_STORE_URL}
          className="inline-flex h-14 flex-1 items-center justify-center rounded-2xl bg-secondary px-6 text-base font-semibold text-secondary-foreground"
        >
          Get it on Google Play
        </a>
      </div>
    </main>
  )
}

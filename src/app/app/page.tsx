import type { Metadata } from 'next'

import { Coins } from '@/components/coin'
import { LandingFooter } from '@/components/landing-footer'
import { GetAppButtons } from '@/components/marketing/get-app-buttons'
import { SiteHeader } from '@/components/marketing/site-header'

export const metadata: Metadata = {
  title: 'Get the app',
  description:
    'Sporty Stocks lives on your phone. Buy shares in your teams with 1,000 Sporty Coins of play money. Free on iOS and Android.',
  alternates: { canonical: 'https://sportystocks.com/app' },
}

export default function GetTheAppPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-col items-start gap-6 px-6 py-20 md:py-32">
        <p className="font-mono text-xs uppercase tracking-[0.12em] text-text-3">
          iOS · Android · Free
        </p>
        <h1 className="text-5xl font-extrabold leading-none tracking-[-0.045em] md:text-7xl">
          Own your team.
        </h1>
        <p className="text-lg text-text-2">
          Sporty Stocks lives on your phone now. Start with{' '}
          <Coins value={1000} /> of Sporty Coins (SC), play money with no cash
          value. Buy shares in your teams and collect <Coins value={100} /> a
          share if they win it all. No real money, ever.
        </p>
        <GetAppButtons className="mt-2" />
      </main>
      <LandingFooter />
    </>
  )
}

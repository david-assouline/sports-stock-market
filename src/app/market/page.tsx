import type { Metadata } from 'next'
import { AppSidebar } from '@/components/app-sidebar'
import { SiteHeader } from '@/components/site-header'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { getTeamsWithPricing } from './actions'
import { MarketContent } from './market-content'
import { getActiveSports } from '@/lib/config/sports'

export const metadata: Metadata = {
  title: 'Stock Market - Trade NFL, NHL & NBA Team Shares',
  description:
    'Browse and trade shares of 94 professional sports teams. Real-time prices based on championship odds. Buy low, sell high, win big when your team wins it all.',
  alternates: {
    canonical: 'https://sportystocks.com/market',
  },
  openGraph: {
    title: 'Sports Stock Market - Trade Team Shares | Sporty Stocks',
    description:
      'Trade shares of NFL, NHL, and NBA teams. Prices update based on real championship odds.',
    url: 'https://sportystocks.com/market',
    images: [
      {
        url: '/assets/meta-img.png',
        width: 1200,
        height: 630,
        alt: 'Sporty Stocks - Sports Stock Market',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Sports Stock Market - Trade Team Shares | Sporty Stocks',
    description:
      'Trade shares of NFL, NHL, and NBA teams. Prices update based on real championship odds.',
    images: ['/assets/meta-img.png'],
  },
}

export default async function MarketPage() {
  const teams = await getTeamsWithPricing()
  const activeSports = getActiveSports()

  return (
    <SidebarProvider
      style={
        {
          '--sidebar-width': 'calc(var(--spacing) * 72)',
          '--header-height': 'calc(var(--spacing) * 12)',
        } as React.CSSProperties
      }
    >
      <AppSidebar variant="inset" />
      <SidebarInset>
        <SiteHeader />
        <div className="flex flex-1 flex-col overflow-y-auto">
          <div className="@container/main flex flex-1 flex-col gap-2">
            <MarketContent teams={teams} activeSports={activeSports} />
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

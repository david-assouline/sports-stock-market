import type { Metadata } from 'next'
import { AppSidebar } from '@/components/app-sidebar'
import { SiteHeader } from '@/components/site-header'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { LeaderboardContent } from '@/components/leaderboard-content'
import { getLeaderboard, getCurrentUserRank } from './actions'

export const metadata: Metadata = {
  title: 'Leaderboard - Top Sports Stock Traders',
  description:
    'Compete with thousands of sports fans. Weekly, monthly, and all-time rankings. Climb the leaderboard and prove your trading skills.',
  alternates: {
    canonical: 'https://sportystocks.com/leaderboard',
  },
  openGraph: {
    title: 'Top Traders Leaderboard | Sporty Stocks',
    description:
      'See the top performers in the sports stock market. Weekly, monthly, and all-time rankings.',
    url: 'https://sportystocks.com/leaderboard',
    images: [
      {
        url: '/assets/meta-img.png',
        width: 1200,
        height: 630,
        alt: 'Sporty Stocks - Leaderboard',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Top Traders Leaderboard | Sporty Stocks',
    description:
      'See the top performers in the sports stock market. Weekly, monthly, and all-time rankings.',
    images: ['/assets/meta-img.png'],
  },
}

export default async function LeaderboardPage() {
  // Fetch initial leaderboard (all-time) and current user rank in parallel
  const [leaderboard, currentUserRank] = await Promise.all([
    getLeaderboard(50, 'all-time'),
    getCurrentUserRank(),
  ])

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
            <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
              <div className="px-4 lg:px-6">
                <LeaderboardContent
                  initialLeaderboard={leaderboard}
                  currentUserRank={currentUserRank}
                />
              </div>
            </div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

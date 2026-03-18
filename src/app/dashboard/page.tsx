import { AppSidebar } from '@/components/app-sidebar'
import { ChartAreaInteractive } from '@/components/chart-area-interactive'
import { HoldingsTable } from '@/components/holdings-table'
import { PortfolioHero } from '@/components/portfolio-hero'
import { SiteHeader } from '@/components/site-header'
import { TickerBarWrapper } from '@/components/ticker-bar-wrapper'
import { TrendingCard } from '@/components/trending-card'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import {
  getTrendingTeams,
  getPortfolioStats,
  getPortfolioChartData,
  getHoldingsSparklineData,
} from './actions'
import { getPortfolioHoldings } from '@/app/portfolio/actions'
import { getReferralStats } from '@/app/actions/referral'
import { ReferralCard } from '@/components/referral-card'

export default async function DashboardPage() {
  const [
    trendingTeams,
    { holdings, summary },
    portfolioStats,
    chartData,
    referralStats,
  ] = await Promise.all([
    getTrendingTeams(),
    getPortfolioHoldings(),
    getPortfolioStats(),
    getPortfolioChartData('180d'),
    getReferralStats(),
  ])

  const teamIds = holdings.map((h) => h.teamId)
  const sparklineData =
    teamIds.length > 0 ? await getHoldingsSparklineData(teamIds) : {}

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
        <SiteHeader ticker={<TickerBarWrapper />} />
        <div className="flex flex-1 flex-col overflow-y-auto">
          <div className="@container/main flex flex-1 flex-col gap-2">
            <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
              <PortfolioHero stats={portfolioStats} />
              <div className="grid gap-4 px-4 lg:gap-6 lg:px-6 @3xl/main:grid-cols-[1fr_400px]">
                <ChartAreaInteractive data={chartData} />
                <TrendingCard teams={trendingTeams} />
              </div>
              <HoldingsTable
                className="px-4 lg:px-6"
                holdings={holdings}
                summary={summary}
                sparklineData={sparklineData}
              />
              {referralStats && (
                <div className="px-4 lg:px-6">
                  <ReferralCard stats={referralStats} />
                </div>
              )}
            </div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

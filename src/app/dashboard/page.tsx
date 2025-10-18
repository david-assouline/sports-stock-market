import { AppSidebar } from '@/components/app-sidebar'
import { ChartAreaInteractive } from '@/components/chart-area-interactive'
import { HoldingsTable } from '@/components/holdings-table'
import { SectionCards } from '@/components/section-cards'
import { SiteHeader } from '@/components/site-header'
import { TrendingCard } from '@/components/trending-card'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { getTrendingTeams } from './actions'

export default async function DashboardPage() {
  const trendingTeams = await getTrendingTeams()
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
        <div className="flex flex-1 flex-col">
          <div className="@container/main flex flex-1 flex-col gap-2">
            <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
              <SectionCards />
              <div className="grid gap-4 px-4 lg:gap-6 lg:px-6 @3xl/main:grid-cols-[1fr_400px]">
                <ChartAreaInteractive />
                <TrendingCard teams={trendingTeams} />
              </div>
              <HoldingsTable className="px-4 lg:px-6" />
            </div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

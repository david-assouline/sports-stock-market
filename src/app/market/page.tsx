import { AppSidebar } from '@/components/app-sidebar'
import { SiteHeader } from '@/components/site-header'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { getTeamsWithPricing } from './actions'
import { MarketContent } from './market-content'
import { getActiveSports } from '@/lib/config/sports'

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
        <div className="flex flex-1 flex-col">
          <div className="@container/main flex flex-1 flex-col gap-2">
            <MarketContent teams={teams} activeSports={activeSports} />
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

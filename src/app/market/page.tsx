import { AppSidebar } from '@/components/app-sidebar'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { getTeamsWithPricing } from './actions'
import { MarketContent } from './market-content'

export default async function MarketPage() {
  const teams = await getTeamsWithPricing()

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
        <MarketContent teams={teams} />
      </SidebarInset>
    </SidebarProvider>
  )
}

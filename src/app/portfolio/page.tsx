import { AppSidebar } from '@/components/app-sidebar'
import { HoldingsTable } from '@/components/holdings-table'
import { SiteHeader } from '@/components/site-header'
import { TransactionsTable } from '@/components/transactions-table'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getPortfolioHoldings, getPortfolioTransactions } from './actions'

export default async function PortfolioPage() {
  // Fetch portfolio data in parallel
  const [{ holdings, summary }, transactions] = await Promise.all([
    getPortfolioHoldings(),
    getPortfolioTransactions(100), // Fetch last 100 transactions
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
        <div className="flex flex-1 flex-col">
          <div className="@container/main flex flex-1 flex-col gap-2">
            <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
              <Tabs defaultValue="holdings" className="w-full px-4 lg:px-6">
                <TabsList>
                  <TabsTrigger value="holdings">Holdings</TabsTrigger>
                  <TabsTrigger value="transactions">Transactions</TabsTrigger>
                </TabsList>
                <TabsContent value="holdings" className="mt-6">
                  <HoldingsTable
                    showHeader={false}
                    holdings={holdings}
                    summary={summary}
                  />
                </TabsContent>
                <TabsContent value="transactions" className="mt-6">
                  <TransactionsTable transactions={transactions} />
                </TabsContent>
              </Tabs>
            </div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

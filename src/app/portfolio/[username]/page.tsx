import { AppSidebar } from '@/components/app-sidebar'
import { ChartAreaInteractive } from '@/components/chart-area-interactive'
import { HoldingsTable } from '@/components/holdings-table'
import { SiteHeader } from '@/components/site-header'
import { TransactionsTable } from '@/components/transactions-table'
import { DividendsTable } from '@/components/dividends-table'
import { PortfolioCompositionChart } from '@/components/portfolio-composition-chart'
import { SocialStats } from '@/components/social-stats'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  getPortfolioHoldings,
  getPortfolioTransactions,
  getPortfolioDividends,
} from '../actions'
import { getUserSocialStats } from '../social-actions'
import { getPortfolioChartData } from '@/app/dashboard/actions'
import { auth } from '@clerk/nextjs/server'
import connectDB from '@/lib/db/mongoose'
import UserModel from '@/lib/db/models/User'
import { notFound } from 'next/navigation'

interface PortfolioPageProps {
  params: Promise<{
    username: string
  }>
}

export default async function PortfolioPage({ params }: PortfolioPageProps) {
  const { username } = await params

  // Verify user exists
  await connectDB()
  const user = await UserModel.findOne({ username }).lean()

  if (!user) {
    notFound()
  }

  // Check if viewing own portfolio
  const { userId } = await auth()
  const isOwnPortfolio = userId === user.clerkId

  // Fetch portfolio data in parallel
  const [
    { holdings, summary },
    transactions,
    dividends,
    chartData,
    socialStats,
  ] = await Promise.all([
    getPortfolioHoldings(username),
    getPortfolioTransactions(100, username), // Fetch last 100 transactions
    getPortfolioDividends(100, username), // Fetch last 100 dividends
    getPortfolioChartData('30d', username), // Fetch 30 days of data for client-side filtering
    getUserSocialStats(username), // Fetch social stats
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
              {/* Social Stats Header */}
              <div className="px-4 lg:px-6">
                <SocialStats
                  username={username}
                  followers={socialStats.followers}
                  following={socialStats.following}
                  rank={socialStats.rank}
                  isFollowing={socialStats.isFollowing}
                  isOwnProfile={isOwnPortfolio}
                />
              </div>

              {/* Summary Stats */}
              <div className="px-4 lg:px-6">
                <div className="rounded-lg border bg-card px-6 py-4">
                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    {/* Total Portfolio Value */}
                    <div>
                      <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                        Total
                      </div>
                      <div className="mt-1.5 text-xl font-bold">
                        $
                        {summary.totalPortfolioValue.toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </div>
                    </div>

                    {/* Cash Balance */}
                    <div>
                      <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                        Cash
                      </div>
                      <div className="mt-1.5 text-xl font-bold">
                        $
                        {summary.cashBalance.toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </div>
                    </div>

                    {/* Holdings */}
                    <div>
                      <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                        Holdings
                      </div>
                      <div className="mt-1.5 text-xl font-bold">
                        $
                        {summary.totalMarketValue.toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </div>
                      {/*{summary.totalGainLoss !== 0 && (*/}
                      {/*  <div*/}
                      {/*    className={`mt-0.5 text-xs font-medium ${summary.totalGainLoss >= 0 ? 'text-success' : 'text-destructive'}`}*/}
                      {/*  >*/}
                      {/*    {summary.totalGainLoss >= 0 ? '+' : ''}$*/}
                      {/*    {summary.totalGainLoss.toLocaleString('en-US', {*/}
                      {/*      minimumFractionDigits: 2,*/}
                      {/*      maximumFractionDigits: 2,*/}
                      {/*    })}{' '}*/}
                      {/*    ({summary.totalGainLoss >= 0 ? '+' : ''}*/}
                      {/*    {summary.totalGainLossPercent.toFixed(2)}%)*/}
                      {/*  </div>*/}
                      {/*)}*/}
                    </div>

                    {/* Lifetime Dividends */}
                    <div>
                      <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                        Dividends
                      </div>
                      <div className="mt-1.5 text-xl font-bold text-success">
                        $
                        {summary.lifetimeDividends.toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Charts */}
              <div className="grid gap-4 px-4 lg:gap-6 lg:px-6 @3xl/main:grid-cols-2">
                <ChartAreaInteractive data={chartData} />
                <PortfolioCompositionChart holdings={holdings} />
              </div>

              {/* Tabs */}
              <Tabs defaultValue="holdings" className="w-full px-4 lg:px-6">
                <TabsList>
                  <TabsTrigger value="holdings">Holdings</TabsTrigger>
                  <TabsTrigger value="transactions">Transactions</TabsTrigger>
                  <TabsTrigger value="dividends">Dividends</TabsTrigger>
                </TabsList>
                <TabsContent value="holdings" className="mt-6">
                  <HoldingsTable
                    showHeader={false}
                    holdings={holdings}
                    summary={summary}
                    viewOnly={!isOwnPortfolio}
                  />
                </TabsContent>
                <TabsContent value="transactions" className="mt-6">
                  <TransactionsTable transactions={transactions} />
                </TabsContent>
                <TabsContent value="dividends" className="mt-6">
                  <DividendsTable showHeader={false} dividends={dividends} />
                </TabsContent>
              </Tabs>
            </div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

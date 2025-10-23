import { AppSidebar } from '@/components/app-sidebar'
import { SiteHeader } from '@/components/site-header'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { LeaderboardTable } from '@/components/leaderboard-table'
import { UserRankCard } from '@/components/user-rank-card'
import { getLeaderboard, getCurrentUserRank } from './actions'

export default async function LeaderboardPage() {
  // Fetch leaderboard and current user rank in parallel
  const [leaderboard, currentUserRank] = await Promise.all([
    getLeaderboard(50),
    getCurrentUserRank(),
  ])

  // Check if current user is in the top 50
  const isUserInTop50 = currentUserRank
    ? leaderboard.some((entry) => entry.rank === currentUserRank.rank)
    : false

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
              <div className="px-4 lg:px-6">
                <h1 className="text-3xl font-bold">Leaderboard</h1>
                <p className="text-muted-foreground mt-2">
                  See how you rank against other traders
                </p>
              </div>

              {/* Show user rank card if they're outside top 50 */}
              {currentUserRank && !isUserInTop50 && (
                <div className="px-4 lg:px-6">
                  <UserRankCard userRank={currentUserRank} />
                </div>
              )}

              {/* Leaderboard table */}
              <div className="px-4 lg:px-6">
                <LeaderboardTable leaderboard={leaderboard} />
              </div>

              {/* Show last update time if available */}
              {leaderboard.length > 0 && leaderboard[0]?.snapshotAt && (
                <div className="px-4 lg:px-6">
                  <p className="text-sm text-muted-foreground text-center">
                    Last updated:{' '}
                    {new Date(leaderboard[0].snapshotAt).toLocaleString()}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

import { LandingFooter } from '@/components/landing-footer'
import { SiteHeader } from '@/components/marketing/site-header'
import { TickerBarWrapper } from '@/components/ticker-bar-wrapper'

// Public SEO pages. The logged-in app shell (shadcn sidebar) was retired with
// the move to the native app.
export default function TeamsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <TickerBarWrapper />
      <main className="flex flex-1 flex-col">{children}</main>
      <LandingFooter />
    </div>
  )
}

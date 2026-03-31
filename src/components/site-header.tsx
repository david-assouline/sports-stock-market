'use client'

import { usePathname } from 'next/navigation'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { HeaderUserButton } from '@/components/header-user-button'
import { FeedbackButton } from '@/components/feedback-button'

const pageNames: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/market': 'Buy & Sell',
  '/portfolio': 'Portfolio',
  '/leaderboard': 'Leaderboard',
  '/settings': 'Settings',
}

interface SiteHeaderProps {
  ticker?: React.ReactNode
}

export function SiteHeader({ ticker }: SiteHeaderProps) {
  const pathname = usePathname()

  // Check for dynamic routes
  let pageName = pageNames[pathname]

  if (!pageName) {
    // Handle dynamic portfolio routes like /portfolio/username
    if (pathname.startsWith('/portfolio/')) {
      pageName = 'Portfolio'
    } else {
      pageName = 'Sporty Stocks'
    }
  }

  return (
    <header className="sticky top-0 z-10 flex shrink-0 flex-col border-b bg-background transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height) min-w-0">
      <div className="flex h-16 lg:h-(--header-height) w-full items-center gap-1 px-4 lg:gap-2 lg:px-6 min-w-0">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mx-2 data-[orientation=vertical]:h-4"
        />
        <h1 className="text-base font-medium">{pageName}</h1>
        <div className="ml-auto flex items-center gap-2">
          <FeedbackButton />
          <HeaderUserButton />
        </div>
      </div>
      {ticker && <div className="overflow-hidden w-full">{ticker}</div>}
    </header>
  )
}

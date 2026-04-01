'use client'

import {
  IconChartLine,
  IconDashboard,
  IconShirt,
  IconTrophy,
  IconWallet,
} from '@tabler/icons-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import {
  SidebarGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'

const navItems = [
  {
    title: 'Dashboard',
    url: '/dashboard',
    icon: IconDashboard,
  },
  {
    title: 'Buy & Sell',
    url: '/market',
    icon: IconChartLine,
  },
  {
    title: 'Teams',
    url: '/teams',
    icon: IconShirt,
  },
  {
    title: 'Portfolio',
    url: '/portfolio',
    icon: IconWallet,
  },
  {
    title: 'Leaderboard',
    url: '/leaderboard',
    icon: IconTrophy,
  },
]

export function NavMain() {
  const pathname = usePathname()

  return (
    <SidebarGroup className="px-3 py-4">
      <SidebarMenu className="gap-2">
        {navItems.map((item) => {
          const isActive = pathname === item.url
          return (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton
                tooltip={item.title}
                asChild
                isActive={isActive}
                className="h-14 gap-4 px-4 text-lg [&>svg]:size-7"
              >
                <Link href={item.url}>
                  {item.icon && <item.icon stroke={1.5} />}
                  <span>{item.title}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )
        })}
      </SidebarMenu>
    </SidebarGroup>
  )
}

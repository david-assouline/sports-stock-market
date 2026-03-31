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
  SidebarGroupContent,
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
    <SidebarGroup>
      <SidebarGroupContent className="flex flex-col gap-3">
        <SidebarMenu>
          {navItems.map((item) => {
            const isActive = pathname === item.url
            return (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  tooltip={item.title}
                  asChild
                  isActive={isActive}
                  className="h-12 px-4"
                >
                  <Link href={item.url}>
                    {item.icon && <item.icon className="!size-6" />}
                    <span className="text-lg font-medium">{item.title}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

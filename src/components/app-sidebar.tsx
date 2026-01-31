import * as React from 'react'
import Image from 'next/image'

import { NavMain } from '@/components/nav-main'
import { NavUser } from '@/components/nav-user'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import Link from 'next/link'
import { getCurrentUserData } from '@/app/actions/user'

export async function AppSidebar({
  ...props
}: React.ComponentProps<typeof Sidebar>) {
  // Fetch current user data (with balance)
  const userData = await getCurrentUserData()

  // Default user data if not authenticated
  const user = userData || {
    name: 'Guest',
    username: 'guest',
    email: 'guest@example.com',
    avatar: '/avatars/default.jpg',
    balance: 0,
  }

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="data-[slot=sidebar-menu-button]:!p-2 h-12"
            >
              <Link href="/">
                <Image
                  src="/assets/white-logo.svg"
                  alt="Sporty Stocks"
                  width={28}
                  height={28}
                  className="!size-7"
                />
                <span className="text-xl font-semibold">Sporty Stocks</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>
    </Sidebar>
  )
}

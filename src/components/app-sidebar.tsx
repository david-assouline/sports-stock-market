import * as React from 'react'
import Image from 'next/image'

import { NavMain } from '@/components/nav-main'
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar'
import Link from 'next/link'

export async function AppSidebar({
  ...props
}: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader className="pt-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              size="lg"
              className="hover:bg-transparent active:bg-transparent justify-center"
            >
              <Link href="/" className="flex items-center justify-center gap-3">
                <Image
                  src="/assets/green-logo.svg"
                  alt="Sporty Stocks"
                  width={40}
                  height={40}
                  className="!size-10 shrink-0"
                />
                <span className="text-xl font-semibold group-data-[collapsible=icon]:hidden">
                  Sporty Stocks
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain />
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  )
}

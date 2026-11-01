import { router, usePathname, type Href } from 'expo-router'
import { TabList, TabSlot, Tabs, TabTrigger } from 'expo-router/ui'
import { useEffect } from 'react'

import { FloatingTabBar, TABS } from '@/components/floating-tab-bar'
import { useAuth } from '@/lib/auth'
import { takePendingReturn } from '@/lib/return-to'

export default function TabsLayout() {
  const { session, recovering, profile } = useAuth()
  const ready = !!session && !recovering && !!profile?.onboarded_at
  const pathname = usePathname()
  const finishingLink = pathname.startsWith('/auth')

  // Bring a guest back to where sign-in interrupted them.
  useEffect(() => {
    if (!ready || finishingLink) return
    void takePendingReturn()
      .then((href) => {
        if (href) router.push(href as Href)
      })
      .catch(() => {})
  }, [ready, finishingLink])

  return (
    <Tabs>
      <TabSlot />
      {/* Route definitions only; the visible bar is the floating pill below. */}
      <TabList style={{ display: 'none' }}>
        {TABS.map((tab) => (
          <TabTrigger key={tab.name} name={tab.name} href={tab.href} />
        ))}
      </TabList>
      <FloatingTabBar />
    </Tabs>
  )
}

import { TabList, TabSlot, Tabs, TabTrigger } from 'expo-router/ui'

import { FloatingTabBar, TABS } from '@/components/floating-tab-bar'

export default function TabsLayout() {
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

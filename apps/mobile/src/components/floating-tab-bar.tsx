import * as Haptics from 'expo-haptics'
import { TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui'
import { Pressable, View } from 'react-native'
import Animated, {
  LinearTransition,
  useReducedMotion,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Icon, type IconName } from '@/components/icon'
import { Text } from '@/components/text'
import { useAuth } from '@/lib/auth'
import { useTheme } from '@/theme/theme'

export const TABS: {
  name: string
  href: '/' | '/market' | '/shop' | '/ranks' | '/profile'
  label: string
  icon: IconName
}[] = [
  { name: 'index', href: '/', label: 'Home', icon: 'home' },
  { name: 'market', href: '/market', label: 'Market', icon: 'market' },
  { name: 'shop', href: '/shop', label: 'Shop', icon: 'shop' },
  { name: 'ranks', href: '/ranks', label: 'Ranks', icon: 'ranks' },
  { name: 'profile', href: '/profile', label: 'Profile', icon: 'profile' },
]

const BAR_HEIGHT = 64
const BAR_GAP = 10

/** Space a scrolling screen must leave at the bottom so content clears the pill. */
export function useTabBarClearance(): number {
  const insets = useSafeAreaInsets()
  return BAR_HEIGHT + Math.max(insets.bottom, 12) + BAR_GAP + 16
}

type TabButtonProps = TabTriggerSlotProps & { label: string; icon: IconName }

function TabButton({
  isFocused,
  label,
  icon,
  onPress,
  ...props
}: TabButtonProps) {
  const { c, mode } = useTheme()
  const idle = mode === 'light' ? '#8D93A3' : '#5D6270'
  const reduceMotion = useReducedMotion()

  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!isFocused }}
      hitSlop={4}
      onPress={(e) => {
        if (!isFocused) Haptics.selectionAsync().catch(() => {})
        onPress?.(e)
      }}
    >
      <Animated.View
        layout={
          reduceMotion
            ? undefined
            : LinearTransition.springify().damping(18).stiffness(220)
        }
        style={{
          height: 48,
          minWidth: 48,
          paddingHorizontal: isFocused ? 16 : 0,
          borderRadius: 999,
          backgroundColor: isFocused ? c.onInk : 'transparent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
        }}
      >
        <Icon
          name={icon}
          size={21}
          color={isFocused ? c.ink : idle}
          filled={isFocused}
        />
        {isFocused ? (
          <Text variant="label" weight="700" color={c.ink}>
            {label}
          </Text>
        ) : null}
      </Animated.View>
    </Pressable>
  )
}

/** Brand book option B: a graphite capsule floating above content (inverts in dark mode). */
export function FloatingTabBar() {
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const { session } = useAuth()
  // Home is the portfolio, so guests start on Market without it.
  const tabs = TABS.filter(
    // Home and the Shop need an account; guests start on Market.
    (tab) => session || (tab.name !== 'index' && tab.name !== 'shop')
  )

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: Math.max(insets.bottom, 12) + BAR_GAP - 4,
      }}
    >
      <View
        accessibilityRole="tablist"
        style={{
          marginHorizontal: 20,
          height: BAR_HEIGHT,
          paddingHorizontal: 8,
          borderRadius: 999,
          backgroundColor: c.ink,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          shadowColor: '#0C0E14',
          shadowOpacity: 0.3,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 10 },
          elevation: 12,
        }}
      >
        {tabs.map((tab) => (
          <TabTrigger key={tab.name} name={tab.name} asChild>
            <TabButton label={tab.label} icon={tab.icon} />
          </TabTrigger>
        ))}
      </View>
    </View>
  )
}

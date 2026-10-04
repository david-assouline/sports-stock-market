import { radius } from '@sporty/brand'
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'

import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { useTheme } from '@/theme/theme'

const LINKS = [
  { kind: 'trades', label: 'Trade history', icon: 'market' },
  { kind: 'seasons', label: 'Season results', icon: 'trophy' },
] as const

/**
 * Trade history / Season results as list rows (icon, label, chevron).
 * Standalone it sits in its own surface card; pass `bare` when it already
 * lives inside one (the performance card).
 */
export function ActivityLinks({
  userId,
  teamId,
  bare = false,
}: {
  userId?: string
  teamId?: string
  bare?: boolean
}) {
  const { c } = useTheme()
  return (
    <View
      style={
        bare
          ? undefined
          : {
              backgroundColor: c.surface,
              borderRadius: radius.card,
              paddingHorizontal: 16,
              paddingVertical: 4,
            }
      }
    >
      {LINKS.map((link) => (
        <Pressable
          key={link.kind}
          accessibilityRole="button"
          accessibilityLabel={link.label}
          onPress={() =>
            router.push({
              pathname: '/activity',
              params: {
                ...(userId ? { userId } : {}),
                ...(teamId ? { teamId } : {}),
                kind: link.kind,
              },
            })
          }
          style={({ pressed }) => ({
            minHeight: 44,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Icon name={link.icon} size={18} color={c.text2} />
          <Text variant="label" weight="600" style={{ flex: 1 }}>
            {link.label}
          </Text>
          <Icon name="chevron-right" size={18} color={c.text3} />
        </Pressable>
      ))}
    </View>
  )
}

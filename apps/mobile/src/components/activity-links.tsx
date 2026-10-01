import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/text'
import { useTheme } from '@/theme/theme'

export function ActivityLinks({
  userId,
  teamId,
}: {
  userId?: string
  teamId?: string
}) {
  const { c } = useTheme()
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {(['trades', 'seasons'] as const).map((kind) => (
        <Pressable
          key={kind}
          accessibilityRole="button"
          onPress={() =>
            router.push({
              pathname: '/activity',
              params: {
                ...(userId ? { userId } : {}),
                ...(teamId ? { teamId } : {}),
                kind,
              },
            })
          }
          style={{
            flex: 1,
            minHeight: 48,
            padding: 12,
            borderRadius: 16,
            backgroundColor: c.surface,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text variant="label">
            {kind === 'trades' ? 'Trade history' : 'Season results'}
          </Text>
        </Pressable>
      ))}
    </View>
  )
}

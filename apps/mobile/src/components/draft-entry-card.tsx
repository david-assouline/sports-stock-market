import { radius } from '@sporty/brand'
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'

import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { useDraftDoneToday } from '@/lib/draft'
import { useTheme } from '@/theme/theme'

/**
 * Daily Draft entry for Home (signed in) and Market (guests). Opens /draft;
 * once today's draft is in, it points at the result instead.
 */
export function DraftEntryCard() {
  const { c } = useTheme()
  const done = useDraftDoneToday()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        done ? 'See how your Daily Draft is doing' : 'Play the Daily Draft'
      }
      onPress={() => router.push('/draft')}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        padding: 16,
        borderRadius: radius.card,
        backgroundColor: c.trophySoft,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Icon name="trophy" size={26} color={c.text} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label" weight="700">
          Daily Draft
        </Text>
        <Text variant="caption" color={c.text2}>
          {done
            ? 'Your picks are in. See how they’re doing.'
            : 'Five spins, one team from each. Takes a minute.'}
        </Text>
      </View>
      <Icon name="chevron-right" size={20} color={c.text2} />
    </Pressable>
  )
}

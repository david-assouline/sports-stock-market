import { formatPercent, radius } from '@sporty/brand'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'

import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { isRecapWindow, useWeeklyRecap } from '@/lib/recap'
import { useTheme } from '@/theme/theme'

/** Home, Monday to Wednesday: last week's change, opening the recap. */
export function RecapEntryCard() {
  const { c } = useTheme()
  // Read once per mount; Home remounts often enough for a weekly window.
  const [inWindow] = useState(() => isRecapWindow(new Date()))
  const recap = useWeeklyRecap(inWindow)
  const r = recap.data
  if (!inWindow || !r) return null
  const pct = r.changePct
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open your week in review"
      onPress={() => router.push('/recap')}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        padding: 16,
        borderRadius: radius.card,
        backgroundColor: c.surface,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Icon name="ranks" size={24} color={c.text} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label" weight="700">
          Your week in review
        </Text>
        <Text variant="caption" color={c.text2}>
          {pct === null
            ? 'See how your teams did.'
            : `${formatPercent(pct)} last week${r.best ? `, led by the ${r.best.teamName}` : ''}.`}
        </Text>
      </View>
      <Icon name="chevron-right" size={18} color={c.text3} />
    </Pressable>
  )
}

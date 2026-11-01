import { radius } from '@sporty/brand'
import { router } from 'expo-router'
import { Pressable, ScrollView, View } from 'react-native'

import { Text } from '@/components/text'
import { useMyGroups } from '@/lib/groups'
import { useTheme } from '@/theme/theme'

/** Ranks: chips for the player's private groups, plus "New group". */
export function GroupsRow() {
  const { c } = useTheme()
  const groups = useMyGroups()
  const list = groups.data ?? []
  const chip = {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center' as const,
    borderRadius: radius.pill,
  }
  return (
    <View style={{ gap: 8 }}>
      <Text variant="overline" color={c.text3}>
        Your groups
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {list.map((g) => (
          <Pressable
            key={g.id}
            accessibilityRole="button"
            accessibilityLabel={`${g.name}, you're number ${g.myRank} of ${g.members}`}
            onPress={() =>
              router.push({ pathname: '/groups/[id]', params: { id: g.id } })
            }
            style={{ ...chip, backgroundColor: c.surface }}
          >
            <Text variant="label" weight="600" numberOfLines={1}>
              {g.name}
              <Text variant="label" color={c.text3}>
                {'  '}#{g.myRank}
              </Text>
            </Text>
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Create a group"
          onPress={() => router.push('/groups/new')}
          style={{
            ...chip,
            borderWidth: 1,
            borderColor: c.line,
            borderStyle: 'dashed',
          }}
        >
          <Text variant="label" weight="600">
            + New group
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  )
}

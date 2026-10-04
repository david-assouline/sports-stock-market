import { radius } from '@sporty/brand'
import { View } from 'react-native'
import { Text } from '@/components/text'
import { Icon } from '@/components/icon'
import { StateNote } from '@/components/ui'
import { useQuery } from '@/lib/queries'
import { supabase } from '@/lib/supabase'
import { useTheme } from '@/theme/theme'

export function PlayerBadges({ userId }: { userId: string }) {
  const { c } = useTheme()
  const query = useQuery(`badges:${userId}`, async () => {
    const [catalogue, earned] = await Promise.all([
      supabase.from('game_badges').select('key,name,detail').order('position'),
      supabase
        .from('game_earned_badges')
        .select('badge_key,earned_at')
        .eq('user_id', userId),
    ])
    if (catalogue.error || earned.error)
      throw new Error('Could not load badges.')
    const keys = new Set(
      (earned.data ?? []).map((row) => row.badge_key as string)
    )
    return (catalogue.data ?? []).filter((row) =>
      keys.has(row.key as string)
    ) as { key: string; name: string; detail: string }[]
  })
  return (
    <View style={{ gap: 12 }}>
      <Text variant="headline">Badges</Text>
      <StateNote
        loading={query.loading}
        error={query.error}
        empty={query.data?.length === 0 ? 'No badges earned yet.' : undefined}
      />
      {query.data?.map((badge) => (
        <View
          key={badge.key}
          style={{
            backgroundColor: c.surface,
            padding: 14,
            borderRadius: radius.card,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <Icon name="badge" color={c.trophy} size={24} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text variant="label" weight="700">
              {badge.name}
            </Text>
            <Text variant="caption" color={c.text2}>
              {badge.detail}
            </Text>
          </View>
        </View>
      ))}
    </View>
  )
}

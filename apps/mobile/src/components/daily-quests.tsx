import { radius } from '@sporty/brand'
import { router, type Href } from 'expo-router'
import { Pressable, View } from 'react-native'

import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { useGame } from '@/lib/game'
import { questStatus, type QuestKey } from '@/lib/quests'
import { useTheme } from '@/theme/theme'

/** Where each quest gets done. */
const QUEST_HREF: Partial<Record<QuestKey, Href>> = {
  'team-today': '/market',
  trade: '/market',
  movers: '/market',
  friend: '/ranks',
}

/** Today's three quests: one line each, a dot per quest, the gift status. */
export function DailyQuests({ full = false }: { full?: boolean }) {
  const { c } = useTheme()
  const game = useGame()
  const quests = game.data?.quests
  if (!quests || quests.items.length === 0) return null
  const done = quests.items.filter((q) => q.done).length
  const time = (iso: string) =>
    new Date(iso).toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    })
  return (
    <View style={{ gap: 10 }}>
      <View
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
        accessible
        accessibilityLabel={`Today's quests, ${done} of ${quests.items.length} done`}
      >
        <Text variant="headline" style={{ flex: 1 }}>
          Today
        </Text>
        <View style={{ flexDirection: 'row', gap: 5 }}>
          {quests.items.map((q) => (
            <View
              key={q.key}
              style={{
                width: 9,
                height: 9,
                borderRadius: 5,
                backgroundColor: q.done ? c.trophy : c.surface,
                borderWidth: q.done ? 0 : 1.5,
                borderColor: c.text3,
              }}
            />
          ))}
        </View>
      </View>
      <View
        style={{
          backgroundColor: c.surface,
          borderRadius: radius.card,
          paddingHorizontal: 16,
          paddingVertical: 6,
        }}
      >
        {quests.items.map((q) => {
          const href = QUEST_HREF[q.key as QuestKey]
          const go = q.done
            ? undefined
            : q.key === 'gift'
              ? game.giftCount > 0
                ? game.openGifts
                : undefined
              : href
                ? () => router.navigate(href)
                : undefined
          return (
            <Pressable
              key={q.key}
              testID={`quest-${q.key}`}
              accessibilityRole={go ? 'button' : undefined}
              accessibilityLabel={`${q.name}, ${q.done ? 'done' : 'to do'}`}
              disabled={!go}
              onPress={go}
              hitSlop={{ top: 2, bottom: 2 }}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                minHeight: 40,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <View
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 10,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: q.done ? c.trophy : c.bg,
                }}
              >
                {q.done ? (
                  <Icon
                    name="check"
                    size={12}
                    color={c.onTrophy}
                    strokeWidth={3}
                  />
                ) : null}
              </View>
              <Text
                variant="label"
                weight={q.done ? '400' : '600'}
                color={q.done ? c.text2 : c.text}
                numberOfLines={1}
                style={{ flex: 1 }}
              >
                {q.name}
              </Text>
              {go ? (
                <Icon name="chevron-right" size={14} color={c.text3} />
              ) : null}
            </Pressable>
          )
        })}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            minHeight: 36,
          }}
        >
          <Icon name="gift" size={14} color={c.text2} />
          <Text variant="caption" color={c.text2} style={{ flex: 1 }}>
            {questStatus(quests, time)}
          </Text>
          {full ? (
            <Text variant="caption" color={c.text3}>
              {`${quests.month_sets}/${quests.month_target} this month`}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  )
}

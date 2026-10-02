import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import { Coins } from '@/components/coin'
import { Text } from '@/components/text'
import { Icon } from '@/components/icon'
import { StateNote } from '@/components/ui'
import { useGame, type GameBadge } from '@/lib/game'
import { useTheme } from '@/theme/theme'

export function GameProgress({ full = false }: { full?: boolean }) {
  const { c } = useTheme()
  const game = useGame()
  const data = game.data
  if (!data)
    return (
      <StateNote
        loading={game.loading}
        error={game.error}
        onRetry={() => void game.refresh()}
        retrying={game.loading}
        stale={game.data !== undefined}
      />
    )
  return (
    <View style={{ gap: 14 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Text variant="headline">This week</Text>
        {!full ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/achievements')}
            style={{ minHeight: 44, justifyContent: 'center' }}
          >
            <Text variant="caption" weight="700">
              All progress →
            </Text>
          </Pressable>
        ) : null}
      </View>
      <View
        style={{
          backgroundColor: c.surface,
          borderRadius: 20,
          padding: 16,
          gap: 20,
        }}
      >
        {data.challenges.map((challenge) => (
          <View key={challenge.key} style={{ gap: 8 }}>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <Text variant="label" weight="700" style={{ flex: 1 }}>
                {challenge.name}
              </Text>
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
              >
                <Text
                  variant="caption"
                  color={challenge.rewarded ? c.gain : c.text2}
                >
                  {challenge.rewarded
                    ? '✓'
                    : `${challenge.progress}/${challenge.target} ·`}
                </Text>
                <Coins
                  value={challenge.reward}
                  variant="caption"
                  signed={challenge.rewarded}
                  color={challenge.rewarded ? c.gain : c.text2}
                />
                {challenge.rewarded ? (
                  <Text variant="caption" color={c.gain}>
                    earned
                  </Text>
                ) : null}
              </View>
            </View>
            {full ? (
              <Text variant="caption" color={c.text2}>
                {challenge.detail}
              </Text>
            ) : null}
            <View
              accessibilityRole="progressbar"
              accessibilityLabel={challenge.name}
              accessibilityValue={{
                min: 0,
                max: challenge.target,
                now: challenge.progress,
              }}
              style={{ height: 5, backgroundColor: c.bg, borderRadius: 5 }}
            >
              <View
                style={{
                  height: 5,
                  borderRadius: 5,
                  backgroundColor: c.trophy,
                  width: `${Math.min(100, (challenge.progress / challenge.target) * 100)}%`,
                }}
              />
            </View>
          </View>
        ))}
      </View>
      {full ? (
        <>
          <Text variant="caption" color={c.text3}>
            Resets{' '}
            {new Date(data.resets_at).toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
              timeZone: data.timezone,
            })}{' '}
            at midnight · {data.timezone}
          </Text>
          <Text variant="headline">Badges</Text>
          {data.badges.map((badge) => (
            <BadgeRow key={badge.key} badge={badge} />
          ))}
          <Text variant="caption" color={c.text2}>
            Each badge pays once. Weekly challenges pay once per week. Rewards
            count toward your SC balance and game portfolio, and are separate
            from investing P&amp;L.
          </Text>
          <View style={{ gap: 4 }}>
            <Text variant="caption" color={c.text3}>
              Game rewards earned
            </Text>
            <Coins value={data.earned} variant="title" />
          </View>
        </>
      ) : null}
      {game.error ? (
        <StateNote
          error={game.error}
          onRetry={() => void game.refresh()}
          retrying={game.loading}
          stale={game.data !== undefined}
        />
      ) : null}
    </View>
  )
}
function BadgeRow({ badge }: { badge: GameBadge }) {
  const { c } = useTheme()
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: 12,
        alignItems: 'center',
        padding: 16,
        borderRadius: 18,
        backgroundColor: c.surface,
      }}
    >
      <Icon
        name="badge"
        size={28}
        color={badge.earned_at ? c.trophy : c.text3}
      />
      <View style={{ flex: 1, gap: 3 }}>
        <Text variant="label" weight="700">
          {badge.name}
        </Text>
        <Text variant="caption" color={c.text2}>
          {badge.detail}
        </Text>
        <Text variant="caption" color={badge.earned_at ? c.gain : c.text3}>
          {badge.earned_at
            ? `Earned · ${new Date(badge.earned_at).toLocaleDateString()}`
            : `${badge.reward} SC when unlocked`}
        </Text>
      </View>
    </View>
  )
}

import { radius } from '@sporty/brand'
import { router } from 'expo-router'
import type { ReactNode } from 'react'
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
          borderRadius: radius.card,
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
              {challenge.rewarded ? (
                <TrophyChip>
                  <Coins
                    value={challenge.reward}
                    variant="caption"
                    weight="700"
                    signed
                    color={c.onTrophy}
                    coinColor={c.onTrophy}
                  />
                </TrophyChip>
              ) : (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Text variant="caption" color={c.text2}>
                    {`${challenge.progress}/${challenge.target} ·`}
                  </Text>
                  <Coins
                    value={challenge.reward}
                    variant="caption"
                    color={c.text2}
                  />
                </View>
              )}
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
              weekday: 'short',
              timeZone: data.timezone,
            })}{' '}
            at midnight, {cityName(data.timezone)} time
          </Text>
          <Text variant="headline">Badges</Text>
          {data.badges.map((badge) => (
            <BadgeRow key={badge.key} badge={badge} />
          ))}
          <Text variant="caption" color={c.text3}>
            Each badge pays once. Weekly challenges pay once per week. Rewards
            add to your Sporty Coins balance and game portfolio, separate from
            investing P&amp;L.
          </Text>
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
/** "America/Toronto" → "Toronto". */
function cityName(timezone: string): string {
  return (timezone.split('/').pop() ?? timezone).replaceAll('_', ' ')
}

/** Game layer: a trophy-yellow chip with a check, for completed items. */
function TrophyChip({ children }: { children: ReactNode }) {
  const { c } = useTheme()
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: radius.chip,
        backgroundColor: c.trophy,
      }}
    >
      <Icon name="check" size={12} color={c.onTrophy} strokeWidth={3} />
      {children}
    </View>
  )
}

function BadgeRow({ badge }: { badge: GameBadge }) {
  const { c } = useTheme()
  const earned = badge.earned_at
    ? new Date(badge.earned_at).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      })
    : null
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: 12,
        alignItems: 'center',
        padding: 16,
        borderRadius: radius.card,
        backgroundColor: c.surface,
      }}
    >
      <Icon name="badge" size={28} color={earned ? c.trophy : c.text3} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text variant="label" weight="700">
          {badge.name}
        </Text>
        <Text variant="caption" color={c.text2}>
          {badge.detail}
        </Text>
      </View>
      {earned ? (
        <View accessibilityLabel={`Earned ${earned}`}>
          <TrophyChip>
            <Text variant="mono" color={c.onTrophy}>
              {earned}
            </Text>
          </TrophyChip>
        </View>
      ) : (
        <View
          accessibilityLabel="Reward when unlocked"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: radius.chip,
            backgroundColor: c.bg,
          }}
        >
          <Icon name="lock" size={12} color={c.text3} />
          <Coins value={badge.reward} variant="caption" color={c.text2} />
        </View>
      )}
    </View>
  )
}

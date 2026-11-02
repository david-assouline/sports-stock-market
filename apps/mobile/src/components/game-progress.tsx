import { radius } from '@sporty/brand'
import { router } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { useState, type ReactNode } from 'react'
import { Animated, Easing, Pressable, View } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { Coins } from '@/components/coin'
import { DailyQuests } from '@/components/daily-quests'
import { FriendPickCard } from '@/components/friend-pick'
import { Text } from '@/components/text'
import { Icon } from '@/components/icon'
import { InviteCard } from '@/components/invite-card'
import { StateNote } from '@/components/ui'
import { useGame, type GameBadge, type GameEvent } from '@/lib/game'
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
      <FriendPickCard />
      <DailyQuests full={full} />
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        {/* Android under-measures headlines at large font sizes inside a
            space-between row and clips the second word; claim the width. */}
        <Text variant="headline" style={{ flex: 1 }}>
          This week
        </Text>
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
              {giftsFor(
                game.unclaimed,
                `challenge:${data.week}:${challenge.key}`
              ).length > 0 ? (
                <ClaimChip
                  rewardKey={`challenge:${data.week}:${challenge.key}`}
                  shares={sharesIn(
                    giftsFor(
                      game.unclaimed,
                      `challenge:${data.week}:${challenge.key}`
                    )
                  )}
                />
              ) : challenge.rewarded ? (
                <TrophyChip>
                  <Reward
                    openings={challenge.openings}
                    coins={challenge.reward}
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
                  <Reward
                    openings={challenge.openings}
                    coins={challenge.reward}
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
      {full ? null : <InviteCard />}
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
          <InviteCard />
          <Text variant="headline">Badges</Text>
          {data.badges.map((badge) => (
            <BadgeRow key={badge.key} badge={badge} />
          ))}
          <Text variant="caption" color={c.text3}>
            Tap a gift to move it to your gift box.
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

/** Unclaimed gifts paid by one reward: its key, or the key plus ":2"… */
function giftsFor(gifts: GameEvent[], key: string) {
  return gifts.filter((g) => g.key === key || g.key?.startsWith(`${key}:`))
}

/** Shares across gifts; each gift multiplies one team. */
function sharesIn(gifts: GameEvent[]) {
  return gifts.reduce((sum, g) => sum + (g.share?.quantity ?? 1), 0)
}

/**
 * Earned gifts waiting on their reward. Tapping pops the chip, sends the gift
 * glyph up and away toward the inbox, then moves the gifts there.
 */
function ClaimChip({
  rewardKey,
  shares,
}: {
  rewardKey: string
  shares: number
}) {
  const { c } = useTheme()
  const { claimGifts } = useGame()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [pop] = useState(() => new Animated.Value(0))
  const [fly] = useState(() => new Animated.Value(0))
  const reduceMotion = useReducedMotion()
  const claim = () => {
    if (busy) return
    setBusy(true)
    setFailed(false)
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
    pop.setValue(0)
    fly.setValue(reduceMotion ? 1 : 0)
    const done = () => {
      void claimGifts(rewardKey)
        .catch(() => false)
        .then((ok) => {
          if (ok)
            void Haptics.notificationAsync(
              Haptics.NotificationFeedbackType.Success
            ).catch(() => {})
          // A thrown claim must not leave the button stuck on busy.
          else setFailed(true)
          setBusy(false)
        })
    }
    if (reduceMotion) return done()
    Animated.parallel([
      Animated.sequence([
        Animated.timing(pop, {
          toValue: 1,
          duration: 120,
          useNativeDriver: true,
        }),
        Animated.spring(pop, {
          toValue: 0,
          friction: 4,
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(fly, {
        toValue: 1,
        duration: 650,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(done)
  }
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          shares === 1
            ? 'Add your 1-share gift to your gift box'
            : `Add your ${shares}-share gift to your gift box`
        }
        accessibilityState={{ disabled: busy }}
        accessibilityHint={failed ? 'That did not work. Try again.' : undefined}
        hitSlop={8}
        disabled={busy}
        onPress={claim}
      >
        <Animated.View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: radius.chip,
            backgroundColor: c.trophy,
            transform: [
              {
                scale: pop.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 1.18],
                }),
              },
            ],
          }}
        >
          <Icon name="gift" size={13} color={c.onTrophy} strokeWidth={2.4} />
          <Text variant="caption" weight="700" color={c.onTrophy}>
            {`×${shares}`}
          </Text>
        </Animated.View>
      </Pressable>
      {busy ? (
        <Animated.View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            position: 'absolute',
            left: 8,
            top: 2,
            opacity: fly.interpolate({
              inputRange: [0, 0.2, 1],
              outputRange: [0, 1, 0],
            }),
            transform: [
              {
                translateY: fly.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -56],
                }),
              },
              {
                translateX: fly.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 18],
                }),
              },
              {
                scale: fly.interpolate({
                  inputRange: [0, 0.3, 1],
                  outputRange: [1, 1.6, 0.6],
                }),
              },
            ],
          }}
        >
          <Icon name="gift" size={16} color={c.trophy} strokeWidth={2.4} />
        </Animated.View>
      ) : null}
    </View>
  )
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

/** Share openings when the server reports them, else the coin reward. */
function Reward({
  openings,
  coins,
  color,
  coinColor,
  weight,
  signed,
}: {
  openings?: number
  coins: number
  color: string
  coinColor?: string
  weight?: '700'
  signed?: boolean
}) {
  if (openings === undefined)
    return (
      <Coins
        value={coins}
        variant="caption"
        weight={weight}
        signed={signed}
        color={color}
        coinColor={coinColor}
      />
    )
  // The gift glyph stands in for the coin: the reward is shares to open.
  return (
    <View
      accessible
      accessibilityLabel={
        openings === 1 ? '1 free share' : `${openings} free shares`
      }
      style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}
    >
      {signed ? (
        <Text variant="caption" weight={weight} color={color}>
          +
        </Text>
      ) : null}
      <Icon name="gift" size={13} color={coinColor ?? color} />
      <Text variant="caption" weight={weight} color={color}>
        {`×${openings}`}
      </Text>
    </View>
  )
}

function BadgeRow({ badge }: { badge: GameBadge }) {
  const { c } = useTheme()
  const { unclaimed } = useGame()
  const waiting = giftsFor(unclaimed, `badge:${badge.key}`)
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
      {waiting.length > 0 ? (
        <ClaimChip
          rewardKey={`badge:${badge.key}`}
          shares={sharesIn(waiting)}
        />
      ) : earned ? (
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
          <Reward
            openings={badge.openings}
            coins={badge.reward}
            color={c.text2}
          />
        </View>
      )}
    </View>
  )
}

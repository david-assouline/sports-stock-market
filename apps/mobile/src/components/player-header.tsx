import { radius, teamTint } from '@sporty/brand'
import { setStatusBarStyle } from 'expo-status-bar'
import { router, useFocusEffect } from 'expo-router'
import { useCallback, type ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Icon } from '@/components/icon'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import { Avatar } from '@/components/ui'
import type { AvatarKey } from '@/lib/account'
import type { MarketTeam } from '@/lib/queries'
import { useTheme } from '@/theme/theme'

const WHITE = '#FFFFFF'
const WHITE_MUTED = 'rgba(255,255,255,0.8)'

/**
 * Player header (public profile and your own Profile tab). With a My team it
 * follows the brand book's team header: full-bleed in the team tint (primary,
 * else secondary, else darkened primary, so white type always passes 4.5:1)
 * up under a light status bar. Without one it stays neutral.
 * Must be the first child of a <Screen>.
 */
export function PlayerHeader({
  name,
  avatarKey,
  meta,
  team,
  back = false,
  right,
  chip,
  userId,
}: {
  name: string
  /** Draws the player's Shop frame and flair on the avatar. */
  userId?: string
  avatarKey?: AvatarKey
  /** "Joined Oct 2026 · Rank #4" */
  meta: string
  team: MarketTeam | null
  back?: boolean
  right?: ReactNode
  /** Usually a TeamChip; on your own profile it opens the team picker. */
  chip?: ReactNode
}) {
  const { c, mode } = useTheme()
  const insets = useSafeAreaInsets()
  const tint = team ? teamTint(team.color, team.secondaryColor) : null

  useFocusEffect(
    useCallback(() => {
      if (!tint) return
      setStatusBarStyle('light')
      return () => setStatusBarStyle(mode === 'dark' ? 'light' : 'dark')
    }, [tint, mode])
  )

  const fg = tint ? WHITE : c.text
  const muted = tint ? WHITE_MUTED : c.text3

  return (
    <View
      style={
        tint
          ? {
              backgroundColor: tint,
              // Bleeds past Screen's gutters and top inset, like the team page.
              marginHorizontal: -22,
              marginTop: -(insets.top + 12),
              paddingTop: insets.top + 8,
              paddingHorizontal: 22,
              paddingBottom: 22,
              gap: 16,
            }
          : { gap: 16 }
      }
    >
      {tint ? (
        // Fills the pull-to-refresh overscroll above the header with the tint.
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: -1000,
            height: 1000,
            backgroundColor: tint,
          }}
        />
      ) : null}
      {back || right ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            minHeight: 44,
          }}
        >
          {back ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace('/')
              }
              hitSlop={8}
              style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}
            >
              <Text variant="label" weight="600" color={tint ? WHITE : c.text2}>
                ‹ Back
              </Text>
            </Pressable>
          ) : (
            <View />
          )}
          {right}
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Avatar name={name} avatarKey={avatarKey} userId={userId} size={64} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            variant="title"
            weight="800"
            color={fg}
            numberOfLines={1}
            accessibilityRole="header"
          >
            {name}
          </Text>
          <Text variant="caption" color={muted} numberOfLines={1}>
            {meta}
          </Text>
        </View>
      </View>

      {chip}
    </View>
  )
}

/**
 * The player's team as a chip: white on a team header (brand book chip),
 * surface otherwise. Pass `onPress` to make it a picker trigger.
 */
export function TeamChip({
  team,
  onPress,
  open = false,
  label,
}: {
  team: MarketTeam | null
  onPress?: () => void
  open?: boolean
  /** Shown when there's no team, e.g. "Pick your team". */
  label?: string
}) {
  const { c } = useTheme()
  if (!team && !label) return null
  const tint = team ? teamTint(team.color, team.secondaryColor) : null
  const body = (
    <View
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        minHeight: 40,
        paddingLeft: team ? 6 : 14,
        paddingRight: onPress ? 10 : 14,
        borderRadius: radius.pill,
        backgroundColor: tint ? WHITE : c.surface,
      }}
    >
      {team ? (
        <TeamTile
          ticker={team.ticker}
          color={team.color}
          league={team.league}
          secondary={team.secondaryColor}
          size={28}
        />
      ) : null}
      <Text variant="label" weight="700" color={tint ?? c.text}>
        {team ? team.teamName : label}
      </Text>
      {onPress ? (
        <View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}>
          <Icon name="chevron-right" size={14} color={tint ?? c.text3} />
        </View>
      ) : null}
    </View>
  )
  if (!onPress) return body
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        team ? `My team, ${team.fullName}. Change team` : label
      }
      accessibilityState={{ expanded: open }}
      onPress={onPress}
      style={{ alignSelf: 'flex-start' }}
    >
      {body}
    </Pressable>
  )
}

/** "Joined Oct 2026 · Rank #4" (rank left out until known). */
export function playerMeta(joinedAt: string | undefined, rank?: number) {
  const joined = joinedAt
    ? `Joined ${new Date(joinedAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}`
    : ''
  return [joined, rank ? `Rank #${rank}` : ''].filter(Boolean).join(' · ')
}

import { radius, sportEmoji, sportName } from '@sporty/brand'
import { router } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, Pressable, View } from 'react-native'

import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { trackEvent } from '@/lib/analytics'
import { useAuth } from '@/lib/auth'
import {
  returnLine,
  setSeasonReminder,
  useOffseasonSports,
  type OffseasonSport,
} from '@/lib/seasons'
import { useTheme } from '@/theme/theme'

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

/** Market, above the teams: sports between seasons and when they're back. */
export function OffseasonList() {
  const { c } = useTheme()
  const sports = useOffseasonSports()
  const off = (sports.data ?? []).filter((s) => !s.isActive)
  if (off.length === 0) return null
  return (
    <View style={{ gap: 12 }}>
      <Text
        variant="label"
        weight="700"
        color={c.text2}
        accessibilityRole="header"
      >
        Off-season
      </Text>
      {off.map((s) => (
        <OffseasonRow key={s.sport} sport={s} onChange={sports.refresh} />
      ))}
    </View>
  )
}

function OffseasonRow({
  sport: s,
  onChange,
}: {
  sport: OffseasonSport
  onChange: () => Promise<void>
}) {
  const { c } = useTheme()
  const { session } = useAuth()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const toggle = () => {
    setBusy(true)
    setFailed(false)
    setSeasonReminder(s.sport, !s.reminded)
      .then(() => {
        if (!s.reminded)
          void trackEvent({ name: 'season_reminder_set', sport: s.sport })
        return onChange()
      })
      .catch(() => setFailed(true))
      .finally(() => setBusy(false))
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 22,
          backgroundColor: c.surface,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ fontSize: 22 }}>{sportEmoji(s.sport)}</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label">{sportName(s.sport)}</Text>
        <Text variant="caption" color={failed ? c.loss : c.text3}>
          {failed ? 'Could not save. Try again.' : returnLine(s)}
        </Text>
      </View>
      {/* A reminder is a push, so it needs an account. */}
      {session ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            s.reminded
              ? `Cancel the ${sportName(s.sport)} reminder`
              : `Remind me when ${sportName(s.sport).toLowerCase()} is back`
          }
          accessibilityState={{ selected: s.reminded, busy }}
          disabled={busy}
          onPress={toggle}
          style={{
            minHeight: 40,
            minWidth: 112,
            paddingHorizontal: 14,
            borderRadius: radius.pill,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: s.reminded ? c.surface : c.ink,
          }}
        >
          {busy ? (
            <ActivityIndicator color={s.reminded ? c.text : c.onInk} />
          ) : (
            <Text
              variant="caption"
              weight="700"
              color={s.reminded ? c.text : c.onInk}
            >
              {s.reminded ? 'Reminder set' : 'Remind me'}
            </Text>
          )}
        </Pressable>
      ) : null}
    </View>
  )
}

/** Home, for a week after a sport comes back: a nudge to pick its teams. */
export function SeasonBackCard() {
  const { c } = useTheme()
  const sports = useOffseasonSports()
  // Read once per mount, like the recap window.
  const [now] = useState(() => Date.now())
  const back = (sports.data ?? []).find(
    (s) =>
      s.isActive && s.reopenedAt && now - Date.parse(s.reopenedAt) < WEEK_MS
  )
  if (!back) return null
  const name = sportName(back.sport)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name} is back. Pick your teams`}
      onPress={() =>
        router.push({ pathname: '/market', params: { sport: back.sport } })
      }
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
      <Text style={{ fontSize: 24 }}>{sportEmoji(back.sport)}</Text>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label" weight="700">
          {name} is back
        </Text>
        <Text variant="caption" color={c.text2}>
          {back.returnsLabel
            ? `${back.returnsLabel} is here. Pick your teams.`
            : 'A new season is open. Pick your teams.'}
        </Text>
      </View>
      <Icon name="chevron-right" size={18} color={c.text3} />
    </Pressable>
  )
}

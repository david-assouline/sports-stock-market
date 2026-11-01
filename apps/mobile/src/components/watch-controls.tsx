import { formatCoins, radius } from '@sporty/brand'
import * as Haptics from 'expo-haptics'
import { useState } from 'react'
import { Pressable, View } from 'react-native'

import { Coins } from '@/components/coin'
import { Button, TextField } from '@/components/form'
import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { trackEvent } from '@/lib/analytics'
import { askForPushPermission } from '@/lib/notifications'
import { errorMessage } from '@/lib/supabase'
import {
  parseAlertPrice,
  setPriceAlert,
  watchTeam,
  type Watch,
} from '@/lib/watchlist'
import { useTheme } from '@/theme/theme'

/** Star in the team header: watch or unwatch the team. */
export function WatchStar({
  teamId,
  teamName,
  watching,
  onChange,
}: {
  teamId: string
  teamName: string
  watching: boolean
  onChange: () => void
}) {
  const [busy, setBusy] = useState(false)
  const toggle = async () => {
    if (busy) return
    setBusy(true)
    try {
      await watchTeam(teamId, !watching)
      void Haptics.selectionAsync()
      trackEvent({ name: watching ? 'team_unwatched' : 'team_watched' })
      // Alerts are pushes: ask the first time a player watches a team.
      if (!watching) void askForPushPermission()
      onChange()
    } catch {
      // The star simply stays as it was; the next refresh shows the truth.
    } finally {
      setBusy(false)
    }
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        watching ? `Stop watching the ${teamName}` : `Watch the ${teamName}`
      }
      accessibilityState={{ selected: watching, busy }}
      onPress={() => void toggle()}
      hitSlop={8}
      style={{
        minWidth: 44,
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name="star" size={24} color="#FFFFFF" filled={watching} />
    </Pressable>
  )
}

/** Shown on a watched team: set or clear the price alert. */
export function PriceAlertCard({
  teamId,
  price,
  watch,
  onChange,
}: {
  teamId: string
  price: number
  watch: Watch
  onChange: () => void
}) {
  const { c } = useTheme()
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const save = async (target: number | null) => {
    setBusy(true)
    setError(null)
    try {
      await setPriceAlert(teamId, target)
      setText('')
      if (target !== null) trackEvent({ name: 'price_alert_set' })
      onChange()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  const submit = () => {
    const target = parseAlertPrice(text)
    if (target === null) {
      setError('Enter a price like 5.30.')
      return
    }
    void save(target)
  }

  return (
    <View
      style={{
        borderRadius: radius.card,
        backgroundColor: c.surface,
        padding: 16,
        gap: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="bell" size={18} color={c.text} />
        <Text variant="label" style={{ flex: 1 }}>
          Price alert
        </Text>
      </View>
      {watch.targetPrice !== null ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              flexWrap: 'wrap',
            }}
          >
            <Text variant="body" color={c.text2}>
              When it {watch.targetAbove ? 'rises' : 'falls'} to
            </Text>
            <Coins value={watch.targetPrice} variant="body" decimals={2} />
          </View>
          <Button
            label="Clear"
            variant="secondary"
            busy={busy}
            onPress={() => void save(null)}
          />
        </View>
      ) : (
        <View
          style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}
        >
          <TextField
            value={text}
            onChangeText={(v) => {
              setText(v)
              setError(null)
            }}
            placeholder={formatCoins(price, { decimals: 2 })}
            keyboardType="decimal-pad"
            returnKeyType="done"
            onSubmitEditing={submit}
            accessibilityLabel="Alert price in Sporty Coins"
            error={error ?? undefined}
            style={{ flex: 1 }}
          />
          <Button label="Set" busy={busy} onPress={submit} />
        </View>
      )}
      <Text variant="caption" color={c.text3}>
        You&apos;ll also hear about days it moves 10% or more.
      </Text>
    </View>
  )
}

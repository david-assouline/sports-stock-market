import { radius } from '@sporty/brand'
import { useState } from 'react'
import { Switch, View } from 'react-native'

import { Text } from '@/components/text'
import { trackEvent } from '@/lib/analytics'
import {
  groupOn,
  PUSH_GROUPS,
  withGroup,
  type PushGroup,
} from '@/lib/push-groups'
import { useQuery } from '@/lib/queries'
import { supabase } from '@/lib/supabase'
import { useTheme } from '@/theme/theme'

/** Profile: one switch per kind of push. Saved at once; undone if it fails. */
export function NotificationSettings() {
  const settings = useQuery('push-settings', async () => {
    const { data, error } = await supabase.rpc('get_push_settings')
    if (error) throw new Error(error.message)
    return (data as string[] | null) ?? []
  })
  // The switches show the player's latest choice until the server agrees.
  const [edited, setMuted] = useState<string[] | null>(null)
  const [failed, setFailed] = useState(false)
  const muted = edited ?? settings.data
  if (!muted) return null
  const change = (group: PushGroup, value: boolean) => {
    const before = muted
    const next = withGroup(muted, group, value)
    setMuted(next)
    setFailed(false)
    void supabase
      .rpc('set_push_muted', { p_kinds: next })
      .then(({ error }) => {
        if (error) throw error
        void trackEvent({
          name: 'push_setting_changed',
          setting: group.key,
          on: value,
        })
      })
      .then(undefined, () => {
        setMuted(before)
        setFailed(true)
      })
  }
  return (
    <NotificationSettingsView muted={muted} onChange={change} failed={failed} />
  )
}

export function NotificationSettingsView({
  muted,
  onChange,
  failed = false,
}: {
  muted: readonly string[]
  onChange: (group: PushGroup, on: boolean) => void
  failed?: boolean
}) {
  const { c } = useTheme()
  return (
    <View
      style={{
        borderRadius: radius.card,
        backgroundColor: c.surface,
        padding: 16,
        gap: 14,
      }}
    >
      <Text variant="label" weight="700">
        Notifications
      </Text>
      {PUSH_GROUPS.map((group) => (
        <View
          key={group.key}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="label">{group.label}</Text>
            <Text variant="caption" color={c.text3}>
              {group.detail}
            </Text>
          </View>
          <Switch
            value={groupOn(muted, group)}
            // Green is for gains; switches are ink like primary buttons.
            trackColor={{ true: c.ink }}
            accessibilityLabel={group.label}
            onValueChange={(value) => onChange(group, value)}
          />
        </View>
      ))}
      {failed ? (
        <Text variant="caption" color={c.loss}>
          Could not save that. Check your connection and try again.
        </Text>
      ) : null}
    </View>
  )
}

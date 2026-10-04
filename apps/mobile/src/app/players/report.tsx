import { router, useLocalSearchParams } from 'expo-router'
import { useRef, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Pressable,
  TextInput,
  View,
} from 'react-native'

import { Text } from '@/components/text'
import { BackHeader, Screen } from '@/components/ui'
import {
  blockPlayer,
  REPORT_REASONS,
  reportPlayer,
  type ReportReason,
} from '@/lib/social'
import { sansFamily } from '@/theme/fonts'
import { useTheme } from '@/theme/theme'

export default function ReportPlayerScreen() {
  const { id, username } = useLocalSearchParams<{
    id: string
    username?: string
  }>()
  const { c, mode } = useTheme()
  const name = username ?? 'this player'
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const locked = useRef(false)

  const submit = async () => {
    if (locked.current || !reason || !id) return
    locked.current = true
    setBusy(true)
    setError(null)
    try {
      await reportPlayer(id, reason, details)
      setSent(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send the report.')
    } finally {
      locked.current = false
      setBusy(false)
    }
  }

  const block = async () => {
    if (!id || busy) return
    setBusy(true)
    try {
      await blockPlayer(id)
      setBlocked(true)
    } catch (e) {
      Alert.alert(
        'Could not block',
        e instanceof Error ? e.message : 'Try again.'
      )
    } finally {
      setBusy(false)
    }
  }

  if (sent) {
    return (
      <Screen>
        <BackHeader />
        <Text variant="title">Thanks. We got your report.</Text>
        <Text color={c.text2}>
          We review every report within 24 hours and remove usernames or
          accounts that break the rules.
        </Text>
        {blocked ? (
          <Text color={c.text2}>
            You blocked {name}. You won&apos;t see them on leaderboards, search
            or follow lists.
          </Text>
        ) : (
          <ActionButton
            label={`Also block ${name}`}
            onPress={block}
            busy={busy}
          />
        )}
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={{ minHeight: 52, justifyContent: 'center' }}
        >
          <Text variant="label" weight="700">
            Done
          </Text>
        </Pressable>
      </Screen>
    )
  }

  return (
    <Screen>
      <BackHeader />
      <Text variant="title">Report {name}</Text>
      <Text color={c.text2}>
        Tell us what&apos;s wrong. {name} won&apos;t know who reported them.
      </Text>
      <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
        {REPORT_REASONS.map((option) => {
          const selected = option.key === reason
          return (
            <Pressable
              key={option.key}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => {
                setReason(option.key)
                setError(null)
              }}
              style={{
                minHeight: 52,
                paddingHorizontal: 16,
                borderRadius: 16,
                justifyContent: 'center',
                backgroundColor: selected ? c.ink : c.surface,
              }}
            >
              <Text
                variant="label"
                weight="600"
                color={selected ? c.onInk : c.text}
              >
                {option.label}
              </Text>
            </Pressable>
          )
        })}
      </View>
      <TextInput
        accessibilityLabel="Report details"
        placeholder="Add details (optional)"
        placeholderTextColor={c.text3}
        multiline
        maxLength={500}
        editable={!busy}
        value={details}
        onChangeText={setDetails}
        keyboardAppearance={mode}
        selectionColor={c.text}
        textAlignVertical="top"
        style={{
          minHeight: 110,
          padding: 16,
          borderRadius: 16,
          backgroundColor: c.surface,
          color: c.text,
          fontFamily: sansFamily('400'),
          fontSize: 16,
          lineHeight: 24,
        }}
      />
      {error ? (
        <Text accessibilityLiveRegion="polite" color={c.loss}>
          {error}
        </Text>
      ) : null}
      <ActionButton
        label="Send report"
        onPress={submit}
        busy={busy}
        disabled={!reason}
        primary
      />
    </Screen>
  )
}

function ActionButton({
  label,
  onPress,
  busy,
  disabled,
  primary,
}: {
  label: string
  onPress: () => void
  busy: boolean
  disabled?: boolean
  primary?: boolean
}) {
  const { c } = useTheme()
  const off = busy || !!disabled
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      style={{
        minHeight: 52,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 16,
        backgroundColor: primary ? c.ink : c.surface,
        opacity: off ? 0.45 : 1,
      }}
    >
      {busy ? (
        <ActivityIndicator color={primary ? c.onInk : c.text} />
      ) : (
        <Text variant="label" weight="700" color={primary ? c.onInk : c.text}>
          {label}
        </Text>
      )}
    </Pressable>
  )
}

import * as Crypto from 'expo-crypto'
import { router } from 'expo-router'
import { useRef, useState } from 'react'
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native'
import { Text } from '@/components/text'
import { BackHeader, Screen } from '@/components/ui'
import { API_URL, useAuth } from '@/lib/auth'
import { sansFamily } from '@/theme/fonts'
import { useTheme } from '@/theme/theme'

class FeedbackError extends Error {}

export default function FeedbackScreen() {
  const { c, mode } = useTheme()
  const { session } = useAuth()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const locked = useRef(false)
  const attempt = useRef<{ id: string; message: string } | null>(null)

  const submit = async () => {
    const text = message.trim()
    if (locked.current || !text || text.length > 2000 || !session) return
    locked.current = true
    setBusy(true)
    setError(null)
    if (attempt.current?.message !== text)
      attempt.current = { id: Crypto.randomUUID(), message: text }
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 15_000)
    try {
      const response = await fetch(`${API_URL}/api/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(attempt.current),
        signal: controller.signal,
      })
      const result = await response.json().catch(() => null)
      if (!result)
        throw new FeedbackError(
          'Feedback is temporarily unavailable. Your draft is saved here; try again later.'
        )
      if (!response.ok || result.received !== true)
        throw new FeedbackError(
          typeof result.error === 'string'
            ? result.error
            : 'Could not save feedback. Try again.'
        )
      setSent(true)
      setMessage('')
    } catch (e) {
      setError(
        e instanceof FeedbackError
          ? e.message
          : 'We could not confirm receipt. Your draft is saved here; retrying will not send it twice.'
      )
    } finally {
      clearTimeout(timer)
      locked.current = false
      setBusy(false)
    }
  }
  return (
    <Screen>
      <BackHeader />
      <Text variant="title">
        {sent ? 'Thanks for your feedback.' : 'Send feedback'}
      </Text>
      {sent ? (
        <>
          <Text color={c.text2}>
            Your message has been saved for the Sporty Stocks team.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.back()}
            style={{ minHeight: 52, justifyContent: 'center' }}
          >
            <Text variant="label" weight="700">
              Done
            </Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text color={c.text2}>
            Bugs, ideas, or anything we could do better. We read every message.
          </Text>
          <TextInput
            accessibilityLabel="Feedback message"
            placeholder="What’s on your mind?"
            placeholderTextColor={c.text3}
            multiline
            maxLength={2000}
            editable={!busy}
            value={message}
            onChangeText={(value) => {
              setMessage(value)
              setError(null)
            }}
            keyboardAppearance={mode}
            selectionColor={c.text}
            textAlignVertical="top"
            style={{
              minHeight: 180,
              padding: 16,
              borderRadius: 16,
              backgroundColor: c.surface,
              color: c.text,
              fontFamily: sansFamily('400'),
              fontSize: 16,
              lineHeight: 24,
            }}
          />
          <View style={{ alignItems: 'flex-end' }}>
            <Text variant="caption" color={c.text3}>
              {message.length}/2,000
            </Text>
          </View>
          {error ? (
            <Text accessibilityLiveRegion="polite" color={c.loss}>
              {error}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send feedback"
            accessibilityState={{ disabled: busy || !message.trim() }}
            disabled={busy || !message.trim()}
            onPress={submit}
            style={{
              minHeight: 52,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 16,
              backgroundColor: c.ink,
              opacity: busy || !message.trim() ? 0.45 : 1,
            }}
          >
            {busy ? (
              <ActivityIndicator color={c.onInk} />
            ) : (
              <Text variant="label" weight="700" color={c.onInk}>
                Send feedback
              </Text>
            )}
          </Pressable>
        </>
      )}
    </Screen>
  )
}

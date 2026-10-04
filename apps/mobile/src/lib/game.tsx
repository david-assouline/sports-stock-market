import { radius } from '@sporty/brand'
import * as Haptics from 'expo-haptics'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  ActivityIndicator,
  AppState,
  Modal,
  Pressable,
  ScrollView,
  View,
} from 'react-native'
import { useAuth } from '@/lib/auth'
import { supabase } from '@/lib/supabase'
import { trackEvent } from '@/lib/analytics'
import { Text } from '@/components/text'
import { Coins } from '@/components/coin'
import { Icon } from '@/components/icon'
import { useTheme } from '@/theme/theme'

export interface GameChallenge {
  key: string
  name: string
  detail: string
  target: number
  reward: number
  progress: number
  completed: boolean
  rewarded: boolean
}
export interface GameBadge {
  key: string
  name: string
  detail: string
  reward: number
  earned_at: string | null
}
export interface GameEvent {
  id: string
  kind: 'daily' | 'challenge' | 'badge' | 'milestone' | 'season'
  name: string
  amount: number
  detail: string
}
export interface GameLayer {
  timezone: string
  day: string
  week: string
  resets_at: string
  day_ends_at: string
  day_seconds_remaining: number
  streak: number
  best_streak: number
  opened_today: boolean
  at_risk: boolean
  earned: number
  challenges: GameChallenge[]
  badges: GameBadge[]
  events: GameEvent[]
}
interface GameContextValue {
  data?: GameLayer
  error: string | null
  loading: boolean
  refresh: (recordOpen?: boolean) => Promise<void>
}
const GameContext = createContext<GameContextValue | null>(null)

export function GameProvider({ children }: { children: ReactNode }) {
  const { session, profile, recovering } = useAuth()
  const uid = session?.user.id
  const enabled = !!uid && !!profile?.onboarded_at && !recovering
  const [result, setResult] = useState<{
    uid: string
    data?: GameLayer
    error: string | null
  }>()
  const seq = useRef(0)
  const invalidate = useCallback(() => {
    seq.current += 1
  }, [])
  const data = enabled && result?.uid === uid ? result.data : undefined
  const error = enabled && result?.uid === uid ? result.error : null
  const refresh = useCallback(
    async (recordOpen = false) => {
      if (!uid || !enabled) return
      const ticket = ++seq.current
      try {
        const timezone =
          Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
        const { data, error } = await supabase.rpc('sync_game_layer', {
          p_timezone: timezone,
          p_record_open: recordOpen,
        })
        if (error || !data)
          throw new Error('Could not load your progress. Try again.')
        if (ticket === seq.current)
          setResult({ uid, data: data as GameLayer, error: null })
      } catch (e) {
        if (ticket === seq.current)
          setResult((old) => ({
            uid,
            data: old?.uid === uid ? old.data : undefined,
            error: e instanceof Error ? e.message : 'Could not load progress.',
          }))
      }
    },
    [uid, enabled]
  )

  useEffect(() => {
    if (!enabled) return
    if (AppState.currentState === 'active') void refresh(true)
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh(true)
    })
    return () => {
      sub.remove()
      invalidate()
    }
  }, [enabled, refresh, invalidate])
  useEffect(() => {
    if (!enabled || !data) return
    // A foreground session crossing midnight counts as an open on the new day.
    const timer = setTimeout(
      () => {
        if (AppState.currentState === 'active') void refresh(true)
      },
      Math.max(
        1000,
        Math.min(86_400_000, data.day_seconds_remaining * 1000 + 1000)
      )
    )
    return () => clearTimeout(timer)
  }, [enabled, data, refresh])

  return (
    <GameContext.Provider
      value={{ data, error, loading: enabled && !data && !error, refresh }}
    >
      {children}
      {enabled && data ? (
        <RewardCelebration key={uid} events={data.events} refresh={refresh} />
      ) : null}
    </GameContext.Provider>
  )
}
export function useGame() {
  const ctx = useContext(GameContext)
  if (!ctx) throw new Error('GameProvider is missing')
  return ctx
}
function RewardCelebration({
  events,
  refresh,
}: {
  events: GameEvent[]
  refresh: () => Promise<void>
}) {
  const { c } = useTheme()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const first = events[0]?.id
  useEffect(() => {
    if (first)
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {})
  }, [first])
  const acknowledge = async () => {
    if (busy) return
    setBusy(true)
    setError(null)
    const { error } = await supabase.rpc('ack_game_events', {
      p_ids: events.map((e) => e.id),
    })
    if (error) setError('Could not close this update. Try again.')
    else {
      // Acknowledged events are never shown again, so each is counted once.
      for (const e of events)
        if (e.kind === 'challenge' || e.kind === 'badge')
          void trackEvent({
            name:
              e.kind === 'challenge' ? 'challenge_complete' : 'badge_earned',
            title: e.name,
          })
      await refresh()
    }
    setBusy(false)
  }
  const total = events.reduce((sum, e) => sum + e.amount, 0)
  return (
    <Modal
      visible={events.length > 0}
      transparent
      animationType="fade"
      onRequestClose={acknowledge}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.65)',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <View
          style={{
            backgroundColor: c.bg,
            borderRadius: 28,
            padding: 24,
            maxHeight: '85%',
          }}
        >
          <ScrollView contentContainerStyle={{ gap: 16 }}>
            <Icon name="trophy" size={40} color={c.trophy} />
            <Text variant="title" weight="800">
              {events.length === 1 ? events[0]?.name : 'Your game, growing.'}
            </Text>
            {total > 0 ? (
              <Coins value={total} variant="display" signed />
            ) : null}
            {events.slice(0, 4).map((e) => (
              <View key={e.id} style={{ gap: 3 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    gap: 8,
                  }}
                >
                  <Text variant="label" weight="700" style={{ flex: 1 }}>
                    {e.name}
                  </Text>
                  {e.amount > 0 ? (
                    <Coins value={e.amount} variant="label" signed />
                  ) : null}
                </View>
                <Text variant="caption" color={c.text2}>
                  {e.detail}
                </Text>
              </View>
            ))}
            {events.length > 4 ? (
              <Text variant="caption" color={c.text2}>
                Plus {events.length - 4} more updates. Your badges and challenge
                rewards are saved.
              </Text>
            ) : null}
            {error ? (
              <Text variant="caption" color={c.loss}>
                {error}
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Continue"
              disabled={busy}
              onPress={acknowledge}
              style={{
                minHeight: 52,
                backgroundColor: c.ink,
                borderRadius: radius.button,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {busy ? (
                <ActivityIndicator color={c.onInk} />
              ) : (
                <Text variant="label" color={c.onInk} weight="700">
                  Continue
                </Text>
              )}
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}

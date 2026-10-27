import { radius } from '@sporty/brand'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { DailyShareReveal, GiftGrid } from '@/components/daily-share-reveal'
import { RewardToast } from '@/components/reward-toast'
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
import type { TierCounts } from '@/lib/gift-odds'
import { claimDrafts } from '@/lib/draft'
import { claimGuestGift } from '@/lib/guest-gift'
import { needsQuest, type GameQuests, type QuestKey } from '@/lib/quests'

export interface GameChallenge {
  key: string
  name: string
  detail: string
  target: number
  reward: number
  /** Share openings paid on completion; the coin reward is only a fallback. */
  openings?: number
  progress: number
  completed: boolean
  rewarded: boolean
}
export interface GameBadge {
  key: string
  name: string
  detail: string
  reward: number
  openings?: number
  earned_at: string | null
}
export interface DailyShare {
  teamId: string
  ticker: string
  teamName: string
  league: string
  color: string
  secondary: string | null
  /** Shares of the team in this gift (a multiplier, 25 for the invite bonus). */
  quantity: number
  /** Price per share when awarded; value is the whole gift. */
  price?: number
  value: number
  /** Eligible teams in the draw; absent on rewards granted before the reel. */
  pool?: number
  /** Sports that were in season for the draw. */
  sports?: string[]
  /** Lowest share price in the draw (5 for a new player's first gifts). */
  minPrice?: number
  /** Teams of each tier in the draw; each team has the same chance. */
  tiers?: TierCounts
  /** Gifts until Epic+ is guaranteed, counting this one (1 = this one). */
  luck?: number | null
  /** Drawn from Epic+ only by bad-luck protection. */
  guaranteed?: boolean
  /** Featured matchup: these teams were `weight`× as likely in this draw. */
  featured?: {
    teamIds: string[]
    weight: number
    home: string
    away: string
    kickoff?: string
  } | null
  /** Featured draws: total weight per tier and overall. */
  tierWeights?: TierCounts
  poolWeight?: number
  /** Sent shares and friend picks: who it came from. */
  from?: string
}
export interface GameEvent {
  id: string
  /** Reward key, e.g. "badge:streak-7:2" or "challenge:2026-10-12:trade". */
  key?: string
  /** Share gifts: false while the gift still waits on its challenge or badge chip. */
  claimed?: boolean
  kind:
    | 'daily'
    | 'challenge'
    | 'badge'
    | 'milestone'
    | 'season'
    | 'referral'
    | 'tradeup'
    | 'quest'
    | 'guest'
    | 'pick'
    | 'sent'
    | 'album'
    | 'call'
  name: string
  amount: number
  detail: string
  share?: DailyShare | null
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
  /** Unopened share gifts, which may be more than the events page holds. */
  gift_count?: number
  /** Streak freezes left (0-2); each covers one missed day. */
  freezes?: number
  /** A broken 7+ streak that opening today or tomorrow brings back. */
  repair?: { streak: number; due: 'today' | 'tomorrow' } | null
  /** Gifts until Epic+ is guaranteed, counting the next one. */
  luck?: number | null
  /** Today's three quests; null before the first sync of the day. */
  quests?: GameQuests | null
  /** Months with a collectible quest badge, "2026-10". */
  quest_badges?: string[]
  /** Today's featured game (3× in daily gift draws). */
  featured?: {
    home: string
    away: string
    homeId: string
    awayId: string
    kickoff: string
    weight: number
  } | null
  /** A free face-down pick from a followed player's Elite+ pull. */
  friend_pick?: FriendPickOffer | null
}
export interface PickTeam {
  ticker: string
  teamName: string
  league: string
  color: string
  secondary: string | null
  price?: number
}
export interface FriendPickOffer {
  id: string
  tier: 'elite' | 'legendary'
  expiresAt: string
  from: { id: string; username: string }
  /** The five teams in name order; which card holds which is server-only. */
  teams: PickTeam[]
}
/** Gifts to reveal: every waiting gift, or the ones behind one chip. */
type GiftQueue = 'all' | string[] | null
interface GameContextValue {
  data?: GameLayer
  error: string | null
  loading: boolean
  refresh: (recordOpen?: boolean) => Promise<void>
  /** Gifts in the inbox (claimed, unopened), oldest first. */
  gifts: GameEvent[]
  giftCount: number
  /** Earned challenge and badge gifts not yet moved into the inbox. */
  unclaimed: GameEvent[]
  /** Moves one reward's gifts into the inbox; false when it failed. */
  claimGifts: (key: string) => Promise<boolean>
  /** Opens the inbox: reveals every gift in it one after another. */
  openGifts: () => void
  /** Reveals specific gifts (by reward id), e.g. a trade-up's new gift. */
  openGiftIds: (ids: string[]) => void
  /** Opens the first gifts on their own as soon as they arrive (onboarding). */
  welcome: () => void
  /** Reports a screen-based quest; the server checks it. No-op if not needed. */
  recordQuest: (key: QuestKey, ref?: string) => void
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
  const [queue, setQueue] = useState<GiftQueue>(null)
  const shares = (data?.events ?? []).filter((e) => e.share)
  const gifts = shares.filter((e) => e.claimed !== false)
  const unclaimed = shares.filter((e) => e.claimed === false)
  const giftCount = Math.max(data?.gift_count ?? 0, gifts.length)
  const openGifts = useCallback(() => setQueue('all'), [])
  const openGiftIds = useCallback((ids: string[]) => setQueue(ids), [])
  // A new player's first gifts open by themselves instead of waiting behind
  // the Home icon.
  const [welcoming, setWelcoming] = useState(false)
  const welcome = useCallback(() => setWelcoming(true), [])
  const activeQueue: GiftQueue =
    queue ?? (welcoming && gifts.length > 0 ? 'all' : null)
  const error = enabled && result?.uid === uid ? result.error : null
  // A gift opened as a guest goes to the new account before its first sync.
  const guestChecked = useRef<string | null>(null)
  const refresh = useCallback(
    async (recordOpen = false) => {
      if (!uid || !enabled) return
      if (guestChecked.current !== uid) {
        guestChecked.current = uid
        if (!(await claimGuestGift().catch(() => false)))
          guestChecked.current = null
        // Drafts played as a guest on this install move to the account too.
        void claimDrafts().catch(() => {})
      }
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
  const quests = data?.quests
  const recordQuest = useCallback(
    (key: QuestKey, ref?: string) => {
      if (!uid || !enabled || !needsQuest(quests, key)) return
      const ticket = ++seq.current
      void Promise.resolve(
        supabase.rpc('record_quest', { p_quest: key, p_ref: ref ?? null })
      )
        .then(({ data, error }) => {
          if (!error && data && ticket === seq.current)
            setResult({ uid, data: data as GameLayer, error: null })
        })
        .catch(() => {})
    },
    [uid, enabled, quests]
  )
  const claimGifts = useCallback(
    async (key: string) => {
      const { error } = await supabase.rpc('claim_game_gifts', { p_key: key })
      if (error) return false
      await refresh()
      return true
    },
    [refresh]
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
  const unlockIn =
    data?.quests?.completed && !data.quests.rewarded
      ? data.quests.unlock_seconds
      : 0
  useEffect(() => {
    if (!enabled || unlockIn <= 0) return
    // The quest gift is granted by the first sync after kickoff.
    const timer = setTimeout(
      () => {
        if (AppState.currentState === 'active') void refresh()
      },
      Math.min(86_400_000, unlockIn * 1000 + 1500)
    )
    return () => clearTimeout(timer)
  }, [enabled, unlockIn, refresh])

  return (
    <GameContext.Provider
      value={{
        data,
        error,
        loading: enabled && !data && !error,
        refresh,
        gifts,
        giftCount,
        unclaimed,
        claimGifts,
        openGifts,
        openGiftIds,
        welcome,
        recordQuest,
      }}
    >
      {children}
      {enabled && data ? (
        <RewardCelebration
          key={uid}
          uid={uid ?? ''}
          events={data.events}
          queue={activeQueue}
          onQueueDone={() => {
            setQueue(null)
            setWelcoming(false)
          }}
          refresh={refresh}
        />
      ) : null}
      {enabled && data && uid ? (
        <RewardToast key={`toast-${uid}`} uid={uid} events={data.events} />
      ) : null}
    </GameContext.Provider>
  )
}
/** The game layer when it's mounted, else null (for shared UI like chips). */
export function useOptionalGame() {
  return useContext(GameContext)
}
/** Reports a screen-based daily quest when the screen opens (if it's needed). */
export function useRecordQuest(key: QuestKey, ref?: string, when = true) {
  const record = useContext(GameContext)?.recordQuest
  useEffect(() => {
    if (when) record?.(key, ref)
  }, [record, key, ref, when])
}
export function useGame() {
  const ctx = useContext(GameContext)
  if (!ctx) throw new Error('GameProvider is missing')
  return ctx
}
/**
 * Coin notices still pop up on their own. Share gifts wait until the player
 * opens them from Home or an earned chip, then reveal one at a time.
 */
function RewardCelebration({
  uid,
  events,
  queue,
  onQueueDone,
  refresh,
}: {
  uid: string
  events: GameEvent[]
  queue: GiftQueue
  onQueueDone: () => void
  refresh: () => Promise<void>
}) {
  const { c } = useTheme()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const notices = events.filter((e) => !e.share)
  const shares = events.filter(
    (e) =>
      e.share &&
      e.claimed !== false &&
      queue !== null &&
      (queue === 'all' || queue.includes(e.id))
  )
  const opening = shares[0]
  // "Open all": every queued gift at once, in a quick grid.
  const [bulk, setBulk] = useState<GameEvent[] | null>(null)
  const queueDone = queue !== null && !opening && !bulk
  useEffect(() => {
    if (queueDone) onQueueDone()
  }, [queueDone, onQueueDone])
  const acknowledging = useRef(false)
  const first = opening ? undefined : notices[0]?.id
  useEffect(() => {
    if (first)
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {})
  }, [first])
  const acknowledge = async (selected = notices): Promise<boolean> => {
    if (acknowledging.current) return false
    acknowledging.current = true
    setBusy(true)
    setError(null)
    try {
      // The server takes at most 20 per call.
      for (let i = 0; i < selected.length; i += 20) {
        const { error } = await supabase.rpc('ack_game_events', {
          p_ids: selected.slice(i, i + 20).map((e) => e.id),
        })
        if (error) throw error
      }
      // Acknowledged events are never shown again, so each is counted once.
      // A badge pays two openings; count it once, with the last one.
      for (const e of selected)
        if (
          (e.kind === 'challenge' || e.kind === 'badge') &&
          !events.some(
            (o) =>
              !selected.includes(o) && o.kind === e.kind && o.name === e.name
          )
        )
          void trackEvent({
            name:
              e.kind === 'challenge' ? 'challenge_complete' : 'badge_earned',
            title: e.name,
          })
      await refresh()
      return true
    } catch {
      setError('Could not close this update. Try again.')
      return false
    } finally {
      acknowledging.current = false
      setBusy(false)
    }
  }
  const total = notices.reduce((sum, e) => sum + e.amount, 0)
  return (
    <Modal
      visible={!!bulk || !!opening || notices.length > 0}
      transparent
      animationType="fade"
      // Backing out of a gift keeps it waiting; it was granted either way.
      onRequestClose={() => {
        if (bulk) setBulk(null)
        if (bulk || opening) onQueueDone()
        else void acknowledge()
      }}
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
            {bulk ? (
              <GiftGrid
                gifts={bulk}
                busy={busy}
                error={error}
                onContinue={() => {
                  void acknowledge(bulk).then((closed) => {
                    if (closed) setBulk(null)
                  })
                }}
              />
            ) : opening?.share ? (
              <DailyShareReveal
                key={opening.id}
                share={opening.share}
                kind={opening.kind}
                name={opening.name}
                remaining={shares.length}
                joined={opening.key === `referral:${uid}`}
                onOpenAll={
                  shares.length >= 3 ? () => setBulk(shares) : undefined
                }
                busy={busy}
                error={error}
                onContinue={() => void acknowledge([opening])}
                onViewTeam={() => {
                  void acknowledge([opening]).then((closed) => {
                    if (closed && opening.share)
                      router.push(`/team/${opening.share.teamId}`)
                  })
                }}
              />
            ) : (
              <>
                <Icon name="trophy" size={40} color={c.trophy} />
                <Text variant="title" weight="800">
                  {notices.length === 1
                    ? notices[0]?.name
                    : 'Your game, growing.'}
                </Text>
                {total > 0 ? (
                  <Coins value={total} variant="display" signed />
                ) : null}
                {notices.slice(0, 4).map((e) => (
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
                {notices.length > 4 ? (
                  <Text variant="caption" color={c.text2}>
                    Plus {notices.length - 4} more updates. Your badges and
                    challenge rewards are saved.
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
                  onPress={() => void acknowledge()}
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
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}

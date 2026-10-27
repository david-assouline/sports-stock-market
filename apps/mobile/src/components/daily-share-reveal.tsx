import {
  CHAMPION_PAYOUT_PER_SHARE,
  formatOdds,
  radius,
  rarityFor,
  sportName,
  type Rarity,
} from '@sporty/brand'
import * as Haptics from 'expo-haptics'
import { useEffect, useRef, useState } from 'react'
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  View,
} from 'react-native'

import { Coins } from '@/components/coin'
import { Icon } from '@/components/icon'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import { useGame, type DailyShare, type GameEvent } from '@/lib/game'
import { playLanding, playTick, useReelSound } from '@/lib/reel-sound'
import { askForReviewAtHighPoint } from '@/lib/review-prompt'
import {
  drawOdds,
  luckLabel,
  openAllSummary,
  revealOrder,
} from '@/lib/gift-odds'
import { featuredLine, weightedIndex } from '@/lib/quests'
import { trackEvent } from '@/lib/analytics'
import { supabase } from '@/lib/supabase'
import { useTheme } from '@/theme/theme'

/** Minimum team price to be in the daily draw; mirrors award_daily_share. */
const MIN_PRICE = 0.5
const TILE = 72
const SLOT = TILE + 16
const REEL_LENGTH = 44
const WIN_INDEX = 38
// Start a few slots in so the reel is full on both sides of the marker.
const START_INDEX = 3
const SPIN_MS = 5600
/** Closest two reel ticks (sound and haptic) may be. */
const TICK_GAP_MS = 45

interface ReelTeam {
  key: string
  ticker: string
  color: string
  secondary: string | null
  league: string
  /** Share price, which sets the tile's rarity color. */
  price: number
}

interface MarketRow {
  id: string
  abbreviation: string
  sport: string
  color: string
  secondary_color: string | null
  price: number | string
}

// Fixed trajectories keep the burst bounded and stable across renders.
// Rarer gifts use more of them (see burstSize).
const CONFETTI = Array.from({ length: 36 }, (_, i) => {
  const angle = (i / 36) * Math.PI * 2
  const distance = 85 + (i % 4) * 14
  return {
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance - 35,
    spin: (i % 2 ? 1 : -1) * (180 + (i % 3) * 90),
  }
})

/**
 * The reel is decoration only. The other teams on it come from the market,
 * but the server picked and granted `share` before this screen opened, so
 * where the reel stops is fixed and opening again never awards a second share.
 */
async function loadReel(share: DailyShare): Promise<ReelTeam[] | null> {
  const { data, error } = await supabase.rpc('get_market')
  if (error || !Array.isArray(data)) return null
  const fillers = (data as MarketRow[])
    .filter(
      (r) =>
        r.id !== share.teamId &&
        Number(r.price) >= (share.minPrice ?? MIN_PRICE) &&
        (!share.sports || share.sports.includes(r.sport))
    )
    .map((r) => ({
      ticker: r.abbreviation,
      color: r.color,
      secondary: r.secondary_color,
      league: r.sport,
      price: Number(r.price),
    }))
  if (fillers.length === 0) return null
  // A featured matchup was 3× as likely in the draw, so it shows up 3× as
  // often on the reel too.
  const boosted = new Set(
    (share.featured?.teamIds ?? []).filter((id) => id !== share.teamId)
  )
  const boostedTickers = new Set(
    (data as MarketRow[])
      .filter((r) => boosted.has(r.id))
      .map((r) => r.abbreviation)
  )
  const weights = fillers.map((f) =>
    boostedTickers.has(f.ticker) ? (share.featured?.weight ?? 1) : 1
  )
  const winner = {
    ticker: share.ticker,
    color: share.color,
    secondary: share.secondary,
    league: share.league,
    price: sharePrice(share),
  }
  return Array.from({ length: REEL_LENGTH }, (_, i) => ({
    key: String(i),
    ...(i === WIN_INDEX
      ? winner
      : fillers[weightedIndex(weights, Math.random())]!),
  }))
}

function sharePrice(share: DailyShare) {
  return share.price ?? share.value / Math.max(1, share.quantity || 1)
}

/** Pieces of confetti for a tier: plain gifts get a small pop, Legendary a storm. */
function burstSize(rarity: Rarity) {
  return 12 + rarity.level * 6
}

type Phase = 'ready' | 'spinning' | 'revealed'

const SOURCE = {
  daily: 'Daily reward',
  challenge: 'Weekly challenge',
  badge: 'Badge earned',
  referral: 'Invite bonus',
  tradeup: 'Trade-up',
  quest: 'Daily quests',
  guest: 'Welcome gift',
  pick: 'Friend pick',
  sent: 'From a friend',
  album: 'Season album',
  call: 'Call it',
} as const
type Source = keyof typeof SOURCE

export function DailyShareReveal({
  share,
  kind,
  name,
  remaining = 1,
  joined = false,
  onOpenAll,
  busy,
  error,
  onContinue,
  onViewTeam,
  primaryLabel = 'View team',
}: {
  share: DailyShare
  /** Which reward paid this opening; anything else reads as the daily share. */
  kind?: string
  name?: string
  /** Unopened gifts including this one. */
  remaining?: number
  /** An invite gift for joining (not for bringing a friend). */
  joined?: boolean
  /** Offered with 3+ gifts queued: reveal them all at once instead. */
  onOpenAll?: () => void
  busy: boolean
  error: string | null
  onContinue: () => void
  onViewTeam: () => void
  /** The revealed state's main button (a guest signs up instead). */
  primaryLabel?: string
}) {
  const { c } = useTheme()
  const source: Source =
    kind && kind !== 'daily' && kind in SOURCE ? (kind as Source) : 'daily'
  // A sent share wasn't drawn, so there's no reel or odds to show.
  const drawnGift = source !== 'sent' && source !== 'pick'
  // One gift can hold several shares of the same team.
  const quantity = Math.max(1, Math.floor(share.quantity || 1))
  const rarity = rarityFor(sharePrice(share))
  const game = useGame()
  useReelSound()
  const [glow] = useState(() => new Animated.Value(0))
  const [phase, setPhase] = useState<Phase>('ready')
  const [reel, setReel] = useState<ReelTeam[] | null | undefined>(
    drawnGift ? undefined : null
  )
  const [showConfetti, setShowConfetti] = useState(false)
  const [burst] = useState(() => new Animated.Value(0))
  const [progress] = useState(() => new Animated.Value(0))
  const [offset] = useState(() => new Animated.Value(-START_INDEX * SLOT))
  // Land somewhere inside the winning tile rather than dead center each time.
  const [nudge] = useState(() => (Math.random() - 0.5) * TILE * 0.6)
  const reduceMotion = useRef(true)
  // A background refresh hands over a new but identical share object; keep
  // the first one so the reel is never rebuilt mid-spin.
  const [drawn] = useState(share)

  useEffect(() => {
    let active = true
    if (!drawnGift) return
    void loadReel(drawn)
      .then((r) => {
        if (active) setReel(r)
      })
      .catch(() => {
        if (active) setReel(null)
      })
    return () => {
      active = false
    }
  }, [drawn, drawnGift])

  useEffect(() => {
    let active = true
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (active) reduceMotion.current = value
      })
      .catch(() => {})
    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (value) => {
        reduceMotion.current = value
        if (value) {
          offset.stopAnimation()
          progress.stopAnimation()
          progress.setValue(1)
          burst.stopAnimation()
          burst.setValue(1)
          glow.stopAnimation()
          glow.setValue(1)
        }
      }
    )
    return () => {
      active = false
      sub.remove()
      offset.stopAnimation()
      progress.stopAnimation()
      burst.stopAnimation()
      glow.stopAnimation()
    }
  }, [offset, progress, burst, glow])

  const finish = () => {
    setPhase('revealed')
    playLanding(rarity.level)
    // An Elite or Legendary pull is a high point worth a rating prompt.
    if (rarity.level >= 3 && drawnGift)
      void askForReviewAtHighPoint(game.data?.best_streak ?? 0)
    void Haptics.notificationAsync(
      Haptics.NotificationFeedbackType.Success
    ).catch(() => {})
    // Elite and Legendary land with a heavier double thump.
    if (rarity.level >= 3)
      setTimeout(() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(
          () => {}
        )
      }, 140)
    if (reduceMotion.current) {
      progress.setValue(1)
      glow.setValue(1)
      return
    }
    setShowConfetti(true)
    glow.setValue(0)
    Animated.sequence([
      Animated.timing(glow, {
        toValue: 1,
        duration: 260,
        useNativeDriver: true,
      }),
      // The top tiers keep pulsing; the rest settle.
      ...(rarity.level >= 3
        ? [
            Animated.loop(
              Animated.sequence([
                Animated.timing(glow, {
                  toValue: 0.55,
                  duration: 700,
                  useNativeDriver: true,
                }),
                Animated.timing(glow, {
                  toValue: 1,
                  duration: 700,
                  useNativeDriver: true,
                }),
              ]),
              { iterations: 3 }
            ),
          ]
        : []),
    ]).start()
    Animated.timing(burst, {
      toValue: 1,
      duration: 1100,
      easing: Easing.linear,
      isInteraction: false,
      useNativeDriver: true,
    }).start()
    Animated.timing(progress, {
      toValue: 1,
      duration: 380,
      useNativeDriver: true,
    }).start()
  }

  const open = () => {
    if (phase !== 'ready') return
    if (
      source === 'daily' ||
      source === 'challenge' ||
      source === 'badge' ||
      source === 'referral' ||
      source === 'quest' ||
      source === 'guest'
    )
      void trackEvent({
        name: 'daily_share_revealed',
        sport: sportName(share.league),
        source,
      })
    // Without a reel (or with reduced motion) show the result straight away.
    if (!reel || reduceMotion.current) {
      offset.setValue(-(WIN_INDEX * SLOT + nudge))
      finish()
      return
    }
    setPhase('spinning')
    let last = START_INDEX
    let lastTick = 0
    const id = offset.addListener(({ value }) => {
      const slot = Math.round(-value / SLOT)
      if (slot !== last) {
        last = slot
        // The fast first second crosses slots quicker than a tick can
        // read, so space them out rather than buzzing.
        const now = Date.now()
        if (now - lastTick < TICK_GAP_MS) return
        lastTick = now
        playTick()
        void Haptics.selectionAsync().catch(() => {})
      }
    })
    Animated.timing(offset, {
      toValue: -(WIN_INDEX * SLOT + nudge),
      // Rarer gifts crawl a little longer before they land.
      duration: SPIN_MS + rarity.level * 350,
      // Fast start, long slow crawl into the winning slot.
      easing: Easing.bezier(0.1, 0.75, 0.15, 1),
      useNativeDriver: true,
    }).start(() => {
      offset.removeListener(id)
      finish()
    })
  }

  const loading = reel === undefined
  const revealed = phase === 'revealed'
  const odds = drawnGift ? drawOdds(share) : []
  const luck = drawnGift ? luckLabel(share.luck) : null
  const featured = drawnGift ? featuredLine(share.featured) : null

  return (
    <View style={{ gap: 18 }}>
      <Text variant="overline" color={c.text3} align="center">
        {SOURCE[source]}
      </Text>
      <Text
        variant="title"
        weight="800"
        align="center"
        accessibilityRole="header"
      >
        {source === 'daily'
          ? revealed
            ? quantity > 1
              ? 'Today’s free shares'
              : 'Today’s free share'
            : quantity > 1
              ? (name ?? 'Your daily gift is ready.')
              : 'Your daily share is ready.'
          : source === 'tradeup' && !revealed
            ? 'Your trade-up is ready.'
            : source === 'sent' && !revealed
              ? `${share.from ?? name ?? 'A friend'} sent you a share.`
              : source === 'guest' && !revealed
                ? 'Your free share is ready.'
                : source === 'quest' && !revealed && name === 'Daily quests'
                  ? 'Your quest gift is ready.'
                  : revealed
                    ? quantity > 1
                      ? 'Your free shares'
                      : 'Your free share'
                    : source === 'referral'
                      ? joined
                        ? 'Your invite gift is here.'
                        : 'Thanks for bringing a friend.'
                      : (name ?? 'Your gift is ready.')}
      </Text>
      {!revealed && quantity > 1 ? (
        <Text
          variant="headline"
          weight="800"
          color={c.text}
          align="center"
        >{`×${quantity} shares of one team`}</Text>
      ) : null}
      {!revealed && remaining > 1 ? (
        <Text variant="label" color={c.text2} align="center">
          {`${remaining} gifts to open`}
        </Text>
      ) : null}

      {reel ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            height: TILE + 40,
            borderRadius: radius.card,
            backgroundColor: c.surface,
            overflow: 'hidden',
            justifyContent: 'center',
          }}
        >
          {revealed ? (
            // The landing slot lights up; the top tiers keep pulsing.
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: 0,
                right: 0,
                backgroundColor: tint(rarity.color, '33'),
                opacity: glow,
              }}
            />
          ) : null}
          <Animated.View
            style={{
              position: 'absolute',
              flexDirection: 'row',
              left: '50%',
              marginLeft: -SLOT / 2,
              transform: [{ translateX: offset }],
            }}
          >
            {reel.map((team, i) => (
              <View
                key={team.key}
                style={{
                  width: SLOT,
                  alignItems: 'center',
                  opacity: revealed && i !== WIN_INDEX ? 0.35 : 1,
                }}
              >
                <ReelTile team={team} landed={revealed && i === WIN_INDEX} />
              </View>
            ))}
          </Animated.View>
          {revealed ? null : (
            // The tier color arrives a beat before the team does.
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: 0,
                right: 0,
                backgroundColor: tint(rarity.color, '24'),
                opacity: offset.interpolate({
                  inputRange: [-(WIN_INDEX * SLOT), -(WIN_INDEX - 4) * SLOT],
                  outputRange: [1, 0],
                  extrapolate: 'clamp',
                }),
              }}
            />
          )}
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: '50%',
              marginLeft: -1,
              top: 0,
              bottom: 0,
              width: 2,
              backgroundColor: c.trophy,
            }}
          />
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: '50%',
              marginLeft: -1.5,
              top: 0,
              bottom: 0,
              width: 3,
              backgroundColor: rarity.color,
              opacity: revealed
                ? 1
                : offset.interpolate({
                    inputRange: [-(WIN_INDEX * SLOT), -(WIN_INDEX - 4) * SLOT],
                    outputRange: [1, 0],
                    extrapolate: 'clamp',
                  }),
            }}
          />
        </View>
      ) : !revealed ? (
        <View
          style={{
            alignSelf: 'center',
            width: 132,
            height: 148,
            borderRadius: radius.card,
            backgroundColor: c.trophySoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {loading ? (
            <ActivityIndicator color={c.trophy} />
          ) : (
            <Text
              variant="display"
              weight="800"
              color={c.trophy}
              accessible={false}
            >
              ?
            </Text>
          )}
        </View>
      ) : null}

      {revealed ? (
        <Animated.View
          accessibilityLiveRegion="polite"
          style={{
            alignItems: 'center',
            gap: 12,
            opacity: progress,
            transform: [
              {
                scale: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.85, 1],
                }),
              },
            ],
          }}
        >
          {reel ? null : (
            <TeamTile
              ticker={share.ticker}
              color={share.color}
              secondary={share.secondary}
              league={share.league}
              size={104}
            />
          )}
          <Text variant="headline" weight="700" align="center">
            {quantity > 1
              ? `You got ${quantity} ${share.teamName} shares`
              : `You got 1 ${share.teamName} share`}
          </Text>
          <Coins value={share.value} variant="title" weight="700" />
          {/* The share's real upside: price is championship odds × 100. */}
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'center',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <Text variant="label" color={c.text2}>
              {formatOdds(sharePrice(share) / CHAMPION_PAYOUT_PER_SHARE)}{' '}
              championship odds · pays
            </Text>
            <Coins
              value={CHAMPION_PAYOUT_PER_SHARE * quantity}
              variant="label"
              color={c.text2}
              decimals={0}
            />
            <Text variant="label" color={c.text2}>
              if they win
            </Text>
          </View>
        </Animated.View>
      ) : (
        <View style={{ alignItems: 'center', gap: 6 }}>
          {featured ? (
            <Text variant="label" color={c.text2} align="center">
              {featured}
            </Text>
          ) : drawnGift && share.pool ? (
            <Text variant="label" color={c.text2} align="center">
              {share.pool === 1
                ? 'One team is in today’s draw.'
                : `${share.pool} teams, same chance each.`}
            </Text>
          ) : null}
          {odds.length > 0 ? (
            // One line at any width: it shrinks before it wraps.
            <Text
              variant="caption"
              align="center"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              accessibilityLabel={`Odds by tier: ${odds
                .map((o) => `${o.rarity.label} ${o.percent}%`)
                .join(', ')}`}
            >
              {odds.map((o, i) => (
                <Text key={o.rarity.key} variant="caption">
                  {i > 0 ? (
                    <Text variant="caption" color={c.text3}>
                      {' · '}
                    </Text>
                  ) : null}
                  <Text
                    variant="caption"
                    weight="600"
                    color={o.rarity.color}
                  >{`${o.rarity.label} ${o.percent}%`}</Text>
                </Text>
              ))}
            </Text>
          ) : null}
          {luck ? (
            <Text variant="caption" color={c.text2} align="center">
              {luck}
            </Text>
          ) : null}
        </View>
      )}

      {showConfetti ? (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ position: 'absolute', left: '50%', top: 130 }}
        >
          {CONFETTI.slice(0, burstSize(rarity)).map((piece, i) => (
            <Animated.View
              key={i}
              style={{
                position: 'absolute',
                width: i % 3 === 0 ? 7 : 5,
                height: i % 3 === 0 ? 7 : 11,
                borderRadius: i % 3 === 0 ? 4 : 1,
                backgroundColor:
                  i % 3 === 0
                    ? rarity.level >= 2
                      ? rarity.color
                      : c.trophy
                    : i % 3 === 1
                      ? c.text2
                      : c.text3,
                opacity: burst.interpolate({
                  inputRange: [0, 0.08, 0.65, 1],
                  outputRange: [0, 1, 1, 0],
                }),
                transform: [
                  {
                    translateX: burst.interpolate({
                      inputRange: [0, 0.35, 1],
                      outputRange: [0, piece.x * 0.8, piece.x],
                    }),
                  },
                  {
                    translateY: burst.interpolate({
                      inputRange: [0, 0.35, 1],
                      outputRange: [0, piece.y, piece.y + 110],
                    }),
                  },
                  {
                    rotate: burst.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0deg', `${piece.spin}deg`],
                    }),
                  },
                ],
              }}
            />
          ))}
        </View>
      ) : null}
      {error ? (
        <Text
          variant="caption"
          color={c.loss}
          align="center"
          accessibilityRole="alert"
        >
          {error}
        </Text>
      ) : null}
      {phase === 'spinning' ? (
        <View style={{ minHeight: 52 }} />
      ) : (
        <Pressable
          testID={revealed ? 'daily-share-view-team' : 'daily-share-reveal'}
          accessibilityRole="button"
          accessibilityLabel={
            revealed ? primaryLabel : 'Reveal your daily share'
          }
          accessibilityState={{ disabled: busy || loading }}
          disabled={busy || loading}
          onPress={revealed ? onViewTeam : open}
          style={{
            minHeight: 52,
            backgroundColor: c.ink,
            borderRadius: radius.button,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {busy || loading ? (
            <ActivityIndicator color={c.onInk} />
          ) : (
            <Text variant="label" weight="700" color={c.onInk}>
              {revealed ? primaryLabel : 'Open'}
            </Text>
          )}
        </Pressable>
      )}
      {!revealed && phase === 'ready' && onOpenAll ? (
        <Pressable
          testID="daily-share-open-all"
          accessibilityRole="button"
          accessibilityLabel={`Open all ${remaining} gifts`}
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          onPress={onOpenAll}
          style={{
            minHeight: 44,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text variant="label" weight="600">
            Open all
          </Text>
        </Pressable>
      ) : null}
      {revealed ? (
        <Pressable
          testID="daily-share-continue"
          accessibilityRole="button"
          accessibilityLabel="Continue"
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          onPress={onContinue}
          style={{
            minHeight: 44,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text variant="label" weight="600">
            Continue
          </Text>
        </Pressable>
      ) : null}
    </View>
  )
}

/** Hex color plus a two-digit alpha, for tier tints. */
function tint(color: string, alpha: string) {
  return /^#[0-9a-f]{6}$/i.test(color) ? `${color}${alpha}` : color
}

/**
 * A reel slot dressed by rarity, CSGO style: a tint that deepens with the
 * tier, a tier-colored bar along the bottom, a border from Epic up and a glow
 * on Legendary.
 */
function ReelTile({ team, landed }: { team: ReelTeam; landed: boolean }) {
  const { c } = useTheme()
  const rarity = rarityFor(team.price)
  const level = rarity.level
  const wash = ['10', '1F', '2B', '38', '47'][level] ?? '10'
  return (
    <View
      style={{
        width: SLOT - 6,
        height: TILE + 26,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        // The tint sits on the reel's surface, so it reads the same in both themes.
        backgroundColor: tint(rarity.color, wash),
        borderWidth: landed ? 2.5 : level >= 2 ? 1.5 : 0,
        borderColor: landed
          ? c.trophy
          : tint(rarity.color, level >= 3 ? 'CC' : '80'),
        shadowColor: rarity.color,
        shadowOpacity: level === 4 ? 0.55 : level === 3 ? 0.3 : 0,
        shadowRadius: level === 4 ? 10 : 6,
        shadowOffset: { width: 0, height: 0 },
        elevation: level >= 3 ? 4 : 0,
      }}
    >
      <TeamTile
        ticker={team.ticker}
        color={team.color}
        secondary={team.secondary}
        league={team.league}
        size={TILE - 18}
      />
      <Text
        variant="overline"
        weight={level >= 3 ? '800' : '600'}
        color={rarity.color}
        numberOfLines={1}
        style={{ fontSize: 8, letterSpacing: 1 }}
      >
        {rarity.label}
      </Text>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 8,
          right: 8,
          bottom: 4,
          height: level === 0 ? 2 : 3 + level,
          borderRadius: 3,
          backgroundColor: rarity.color,
        }}
      />
    </View>
  )
}

const FLIP_MS = 260
const FLIP_GAP_MS = 320

/**
 * "Open all": every queued gift face down in a grid, flipping in turn with
 * the rarest last, then one summary line. The server granted each gift
 * before this opened; the grid only shows them.
 */
export function GiftGrid({
  gifts,
  busy,
  error,
  onContinue,
}: {
  gifts: GameEvent[]
  busy: boolean
  error: string | null
  onContinue: () => void
}) {
  const { c } = useTheme()
  const [ordered] = useState(() => revealOrder(gifts.filter((g) => g.share)))
  const [flips] = useState(() => ordered.map(() => new Animated.Value(0)))
  const [done, setDone] = useState(false)
  const small = ordered.length > 9
  const tile = small ? 64 : 84

  useEffect(() => {
    let active = true
    const timers: ReturnType<typeof setTimeout>[] = []
    const best = Math.max(
      0,
      ...ordered.map((g) => rarityFor(g.share ? sharePrice(g.share) : 0).level)
    )
    const land = () => {
      if (!active) return
      setDone(true)
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {})
      if (best >= 3)
        timers.push(
          setTimeout(() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(
              () => {}
            )
          }, 140)
        )
    }
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (!active) return
        if (reduce) {
          for (const v of flips) v.setValue(1)
          land()
          return
        }
        flips.forEach((_, i) =>
          timers.push(
            setTimeout(
              () => void Haptics.selectionAsync().catch(() => {}),
              i * FLIP_GAP_MS
            )
          )
        )
        Animated.stagger(
          FLIP_GAP_MS,
          flips.map((v) =>
            Animated.timing(v, {
              toValue: 1,
              duration: FLIP_MS,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            })
          )
        ).start(({ finished }) => {
          if (finished) land()
        })
      })
    return () => {
      active = false
      timers.forEach(clearTimeout)
      for (const v of flips) v.stopAnimation()
    }
  }, [ordered, flips])

  return (
    <View style={{ gap: 18 }}>
      <Text variant="overline" color={c.text3} align="center">
        {`${ordered.length} gifts`}
      </Text>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: 8,
        }}
      >
        {ordered.map((g, i) => {
          const share = g.share!
          const rarity = rarityFor(sharePrice(share))
          const flip = flips[i]!
          const qty = Math.max(1, Math.floor(share.quantity || 1))
          return (
            <View
              key={g.id}
              accessible
              accessibilityLabel={`${rarity.label}: ${qty} ${share.teamName} ${qty === 1 ? 'share' : 'shares'}`}
              style={{ width: tile, height: tile + 22 }}
            >
              <Animated.View
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  borderRadius: 14,
                  backgroundColor: c.trophySoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: flip.interpolate({
                    inputRange: [0, 0.5, 0.51, 1],
                    outputRange: [1, 1, 0, 0],
                  }),
                  transform: [
                    {
                      scaleX: flip.interpolate({
                        inputRange: [0, 0.5, 1],
                        outputRange: [1, 0, 1],
                      }),
                    },
                  ],
                }}
              >
                <Icon name="gift" size={small ? 20 : 26} color={c.trophy} />
              </Animated.View>
              <Animated.View
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 2,
                  backgroundColor: tint(
                    rarity.color,
                    ['10', '1F', '2B', '38', '47'][rarity.level] ?? '10'
                  ),
                  borderWidth: rarity.level >= 2 ? 1.5 : 0,
                  borderColor: tint(rarity.color, '80'),
                  opacity: flip.interpolate({
                    inputRange: [0, 0.5, 0.51, 1],
                    outputRange: [0, 0, 1, 1],
                  }),
                  transform: [
                    {
                      scaleX: flip.interpolate({
                        inputRange: [0, 0.5, 1],
                        outputRange: [1, 0, 1],
                      }),
                    },
                  ],
                }}
              >
                <TeamTile
                  ticker={share.ticker}
                  color={share.color}
                  secondary={share.secondary}
                  league={share.league}
                  size={small ? 36 : 48}
                />
                <Text
                  variant="overline"
                  weight={rarity.level >= 3 ? '800' : '600'}
                  color={rarity.color}
                  numberOfLines={1}
                  style={{ fontSize: 8, letterSpacing: 1 }}
                >
                  {rarity.label}
                </Text>
                {qty > 1 ? (
                  <Text
                    variant="caption"
                    weight="700"
                    style={{ position: 'absolute', top: 4, right: 6 }}
                  >{`×${qty}`}</Text>
                ) : null}
              </Animated.View>
            </View>
          )
        })}
      </View>
      <Text
        variant="headline"
        weight="700"
        align="center"
        accessibilityLiveRegion="polite"
        style={{ opacity: done ? 1 : 0 }}
      >
        {openAllSummary(ordered)}
      </Text>
      {error ? (
        <Text
          variant="caption"
          color={c.loss}
          align="center"
          accessibilityRole="alert"
        >
          {error}
        </Text>
      ) : null}
      <Pressable
        testID="gift-grid-continue"
        accessibilityRole="button"
        accessibilityLabel="Continue"
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        onPress={onContinue}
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
          <Text variant="label" weight="700" color={c.onInk}>
            Continue
          </Text>
        )}
      </Pressable>
    </View>
  )
}

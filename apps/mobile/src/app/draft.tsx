import { formatPercent, radius, sportEmoji, sportName } from '@sporty/brand'
import * as Haptics from 'expo-haptics'
import { useEffect, useRef, useState, type RefObject } from 'react'
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  Share,
  View,
} from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { captureRef } from 'react-native-view-shot'

import { Coins } from '@/components/coin'
import { Button } from '@/components/form'
import { CardHeadline, INK, ShareCard } from '@/components/share-card'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import { BackHeader, ChangeChip, Screen, StateNote } from '@/components/ui'
import { trackEvent } from '@/lib/analytics'
import { useAuth } from '@/lib/auth'
import {
  BAND_LABEL,
  DRAFT_SPINS,
  draftShareMessage,
  markDraftDone,
  nextSpinIndex,
  percentileLine,
  pickReturnPct,
  settleLabel,
  shuffleFrames,
  useDraft,
  type DraftPick,
  type DraftResult,
  type DraftState,
  type DraftTeam,
} from '@/lib/draft'
import { useTheme } from '@/theme/theme'

type Finished = Extract<DraftResult, { status: 'live' | 'final' }>

/** Green is for gains only; a flat result stays neutral. */
function toneColor(
  pct: number,
  c: { gain: string; loss: string; text: string }
): string {
  const r = Math.round(pct * 100)
  return r > 0 ? c.gain : r < 0 ? c.loss : c.text
}

const CREST = 72
const FRAMES = 9
const FRAME_MS = 70

function dayLabel(day: string): string {
  const date = new Date(`${day}T12:00:00Z`)
  if (Number.isNaN(date.getTime())) return day
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

export default function DraftScreen() {
  const { session } = useAuth()
  const signedIn = !!session
  const draft = useDraft(signedIn)
  const { state, result, previous, loading, error } = draft
  const spinIndex = state && !state.submitted ? nextSpinIndex(state) : null

  useEffect(() => {
    if (state?.submitted) void markDraftDone(state.day)
  }, [state?.submitted, state?.day])

  const pick = async (index: number, team: DraftTeam) => {
    const next = await draft.pick(index, team.teamId)
    if (!next) return
    if (index === 0) void trackEvent({ name: 'draft_started', signedIn })
    if (next.submitted) {
      const longshots = next.spins.filter(
        (s, i) =>
          s.teams.find((t) => t.teamId === next.picks[i])?.band === 'longshot'
      ).length
      void trackEvent({ name: 'draft_submitted', signedIn, longshots })
    }
  }

  return (
    <Screen
      refreshing={loading && !!state}
      onRefresh={() =>
        state?.submitted ? void draft.refreshResult() : void draft.reload()
      }
    >
      <BackHeader title="Daily Draft" />
      {!state ? (
        <StateNote
          loading={loading}
          error={error}
          onRetry={() => void draft.reload()}
          retrying={loading}
        />
      ) : spinIndex != null ? (
        <SpinView
          state={state}
          index={spinIndex}
          busy={draft.picking}
          error={error}
          onPick={(team) => void pick(spinIndex, team)}
        />
      ) : result ? (
        <ResultView result={result} />
      ) : (
        <StateNote
          loading={loading}
          error={error}
          onRetry={() => void draft.refreshResult()}
        />
      )}
      {previous && previous.id !== result?.id ? (
        <PreviousRow result={previous} />
      ) : null}
    </Screen>
  )
}

function SpinView({
  state,
  index,
  busy,
  error,
  onPick,
}: {
  state: DraftState
  index: number
  busy: boolean
  error: string | null
  onPick: (team: DraftTeam) => void
}) {
  const { c } = useTheme()
  const reduceMotion = useReducedMotion()
  const spin = state.spins[index]
  const [frame, setFrame] = useState<{ index: number; teams: DraftTeam[] }>()
  const [landing] = useState(() => new Animated.Value(1))

  // A short crest shuffle, then the spin's three teams land.
  useEffect(() => {
    if (reduceMotion) return
    const frames = shuffleFrames(state.spins, index, FRAMES)
    let i = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const tick = () => {
      const teams = frames[i]
      if (!teams) return
      setFrame({ index, teams })
      i += 1
      if (i < frames.length) {
        timer = setTimeout(tick, FRAME_MS)
        return
      }
      landing.setValue(0.85)
      Animated.timing(landing, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.back(2)),
        useNativeDriver: true,
      }).start()
      void Haptics.selectionAsync().catch(() => {})
    }
    timer = setTimeout(tick, 0)
    return () => clearTimeout(timer)
  }, [index, state.spins, reduceMotion, landing])

  if (!spin) return null
  const shuffling =
    !reduceMotion && (frame?.index !== index || frame.teams !== spin.teams)
  const shown = shuffling && frame?.index === index ? frame.teams : spin.teams

  return (
    <View style={{ gap: 18 }}>
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {Array.from({ length: DRAFT_SPINS }, (_, i) => (
            <View
              key={i}
              style={{
                flex: 1,
                height: 4,
                borderRadius: 2,
                backgroundColor: i <= index ? c.text : c.surface2,
              }}
            />
          ))}
        </View>
        <Text variant="overline" color={c.text3}>
          Spin {index + 1} of {DRAFT_SPINS}
        </Text>
        <Text variant="title" weight="800">
          {sportEmoji(spin.sport)} Pick one{' '}
          {sportName(spin.sport).toLowerCase()} team
        </Text>
        <Text variant="body" color={c.text2}>
          Scored on how its price moves over the next 24 hours.
        </Text>
      </View>
      <View
        style={{ flexDirection: 'row', gap: 10 }}
        accessibilityLiveRegion="polite"
      >
        {spin.teams.map((team, i) => {
          const face = shown[i] ?? team
          return (
            <Pressable
              key={team.teamId}
              accessibilityRole="button"
              accessibilityLabel={`Pick ${team.fullName}, ${team.band ? BAND_LABEL[team.band] : ''}, price ${team.price.toFixed(2)} Sporty Coins`}
              accessibilityState={{ disabled: busy || shuffling }}
              disabled={busy || shuffling}
              onPress={() => onPick(team)}
              style={({ pressed }) => ({
                flex: 1,
                alignItems: 'center',
                gap: 8,
                paddingVertical: 16,
                paddingHorizontal: 6,
                borderRadius: radius.card,
                backgroundColor: c.surface,
                opacity: pressed ? 0.8 : busy ? 0.6 : 1,
              })}
            >
              <Animated.View
                style={{ transform: [{ scale: shuffling ? 1 : landing }] }}
              >
                <TeamTile
                  ticker={face.ticker}
                  color={face.color}
                  secondary={face.secondary}
                  league={face.sport}
                  size={CREST}
                />
              </Animated.View>
              <Text
                variant="label"
                weight="700"
                numberOfLines={1}
                align="center"
                style={{ opacity: shuffling ? 0 : 1 }}
              >
                {team.name}
              </Text>
              <Text
                variant="overline"
                color={c.text3}
                style={{ opacity: shuffling ? 0 : 1 }}
              >
                {team.band ? BAND_LABEL[team.band] : ' '}
              </Text>
              <View style={{ opacity: shuffling ? 0 : 1 }}>
                <Coins value={team.price} variant="caption" color={c.text2} />
              </View>
            </Pressable>
          )
        })}
      </View>
      {error ? (
        <Text variant="caption" color={c.loss} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      {state.picks.length > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text variant="caption" color={c.text3}>
            Your picks
          </Text>
          {state.picks.map((id, i) => {
            const t = state.spins[i]?.teams.find((x) => x.teamId === id)
            return t ? (
              <TeamTile
                key={id}
                ticker={t.ticker}
                color={t.color}
                secondary={t.secondary}
                league={t.sport}
                size={28}
              />
            ) : null
          })}
        </View>
      ) : null}
    </View>
  )
}

function ResultView({ result }: { result: Finished }) {
  const { c } = useTheme()
  const cardRef = useRef<View>(null)
  const [sharing, setSharing] = useState(false)
  const final = result.status === 'final'

  const share = async () => {
    if (sharing) return
    setSharing(true)
    const message = draftShareMessage(result)
    try {
      // iOS takes the card and the text together; Android shares the text,
      // and the link unfurls to the same card.
      let url: string | undefined
      if (Platform.OS === 'ios') {
        url = await captureRef(cardRef, {
          format: 'png',
          quality: 1,
          result: 'tmpfile',
        }).catch(() => undefined)
      }
      await Share.share(url ? { message, url } : { message })
      void trackEvent({ name: 'draft_shared', status: result.status })
      if (url) void trackEvent({ name: 'share_card_shared', card: 'draft' })
    } catch {
      /* Dismissed or unavailable. */
    } finally {
      setSharing(false)
    }
  }

  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 4 }}>
        <Text variant="overline" color={c.text3}>
          {dayLabel(result.day)} · {final ? 'Final' : 'Live'}
        </Text>
        <Text
          variant="display"
          weight="800"
          color={toneColor(result.returnPct, c)}
          style={{ lineHeight: 72 }}
        >
          {formatPercent(result.returnPct)}
        </Text>
        <Text variant="label" weight="700">
          {percentileLine(result)}
        </Text>
        <Text variant="caption" color={c.text3}>
          {final
            ? `${result.players} ${result.players === 1 ? 'draft' : 'drafts'} that day`
            : settleLabel(result.settlesAt)}
        </Text>
      </View>
      <View
        style={{
          borderRadius: radius.card,
          backgroundColor: c.surface,
          paddingHorizontal: 16,
        }}
      >
        {result.picks.map((p, i) => (
          <PickRow
            key={`${p.teamId}-${i}`}
            pick={p}
            last={i === result.picks.length - 1}
          />
        ))}
      </View>
      <Button
        label="Share your draft"
        busy={sharing}
        onPress={() => void share()}
      />
      <Text variant="caption" color={c.text3} align="center">
        A new draft is ready every day at midnight Eastern.
      </Text>
      <DraftShareCard cardRef={cardRef} result={result} />
    </View>
  )
}

function PickRow({ pick, last }: { pick: DraftPick; last: boolean }) {
  const { c } = useTheme()
  const now = pick.endPrice ?? pick.price
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 12,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: c.line,
      }}
    >
      <TeamTile
        ticker={pick.ticker}
        color={pick.color}
        secondary={pick.secondary}
        league={pick.sport}
        size={36}
      />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label" weight="700" numberOfLines={1}>
          {pick.name}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text variant="caption" color={c.text3}>
            {pick.band ? BAND_LABEL[pick.band] : sportName(pick.sport)}
          </Text>
          <Coins value={pick.pickPrice} variant="caption" color={c.text3} />
          <Text variant="caption" color={c.text3}>
            →
          </Text>
          <Coins value={now} variant="caption" color={c.text3} />
        </View>
      </View>
      {Math.round(pickReturnPct(pick) * 100) !== 0 ? (
        <ChangeChip pct={pickReturnPct(pick)} />
      ) : (
        <Text variant="mono" color={c.text3}>
          {formatPercent(0)}
        </Text>
      )}
    </View>
  )
}

function PreviousRow({ result }: { result: Finished }) {
  const { c } = useTheme()
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        padding: 16,
        borderRadius: radius.card,
        backgroundColor: c.surface,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label" weight="700">
          Your last draft
        </Text>
        <Text variant="caption" color={c.text3}>
          {dayLabel(result.day)} · {percentileLine(result)}
        </Text>
      </View>
      <Text
        variant="headline"
        weight="800"
        color={toneColor(result.returnPct, c)}
      >
        {formatPercent(result.returnPct)}
      </Text>
    </View>
  )
}

/** Offscreen 4:5 card for the share sheet. */
function DraftShareCard({
  cardRef,
  result,
}: {
  cardRef: RefObject<View | null>
  result: Finished
}) {
  return (
    <ShareCard cardRef={cardRef} background={INK}>
      <Text variant="overline" color="rgba(255,255,255,0.8)">
        Daily Draft · {dayLabel(result.day)}
      </Text>
      <CardHeadline>{formatPercent(result.returnPct)}</CardHeadline>
      <Text variant="label" weight="700" color="#FFFFFF">
        {percentileLine(result)}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        {result.picks.map((p, i) => (
          <TeamTile
            key={`${p.teamId}-${i}`}
            ticker={p.ticker}
            color={p.color}
            secondary={p.secondary}
            league={p.sport}
            size={52}
          />
        ))}
      </View>
    </ShareCard>
  )
}

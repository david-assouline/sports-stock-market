import { radius } from '@sporty/brand'
import * as Haptics from 'expo-haptics'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, View } from 'react-native'

import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import {
  matchupLine,
  milestoneHint,
  pendingLine,
  pickLine,
  resultLine,
  streakLine,
  toCallState,
  type CallState,
  type CallTeam,
} from '@/lib/call-it'
import { useGame } from '@/lib/game'
import { unwrap, useQuery } from '@/lib/queries'
import { errorMessage, supabase } from '@/lib/supabase'
import { useTheme } from '@/theme/theme'

const lockTime = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })

/**
 * Home: one free pick a day on today's featured game. Hidden when there's no
 * featured game. A correct-call streak pays gift unlocks at 3, 7 and 15.
 */
export function CallItCard() {
  const { c } = useTheme()
  const game = useGame()
  const query = useQuery<CallState>(
    'call-it',
    async () => toCallState(await unwrap(supabase.rpc('get_call'))),
    !!game.data
  )
  const [chosen, setChosen] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const state = query.data
  const { refresh: refreshGame } = game
  const { refresh: refreshCall } = query

  // A milestone just paid: sync so the gift lands in the inbox.
  const granted = state?.granted ?? 0
  useEffect(() => {
    if (granted > 0) void refreshGame()
  }, [state, granted, refreshGame])

  // Lock the buttons at kickoff without waiting for a refocus.
  const lockIn = state?.featured?.locked
    ? 0
    : (state?.featured?.lockSeconds ?? 0)
  useEffect(() => {
    if (lockIn <= 0 || lockIn > 86_400) return
    const timer = setTimeout(() => void refreshCall(), lockIn * 1000 + 1000)
    return () => clearTimeout(timer)
  }, [lockIn, refreshCall])

  const featured = state?.featured
  if (!state || !featured) return null

  const locked = featured.locked
  const pick = chosen ?? state.pick
  const picked =
    pick === featured.home.id
      ? featured.home
      : pick === featured.away.id
        ? featured.away
        : null
  const busy = chosen !== null
  const streak = streakLine(state.streak)
  const hint = milestoneHint(state.streak)
  const status = picked
    ? pickLine(picked.name, locked, lockTime(featured.kickoff))
    : locked
      ? 'This one has started. Back tomorrow.'
      : null
  const earlier = state.pending
    ? pendingLine(state.pending)
    : state.last
      ? resultLine(state.last)
      : null

  const call = async (team: CallTeam) => {
    if (busy || locked || team.id === state.pick) return
    setChosen(team.id)
    setError(null)
    void Haptics.selectionAsync().catch(() => {})
    try {
      const { error } = await supabase.rpc('make_call', { p_team: team.id })
      if (error) throw error
      await refreshCall()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setChosen(null)
    }
  }

  return (
    <View
      testID="call-it-card"
      style={{
        backgroundColor: c.surface,
        borderRadius: radius.card,
        padding: 16,
        gap: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text variant="overline" color={c.text3} style={{ flex: 1 }}>
          Call it
        </Text>
        {streak ? (
          <View
            style={{
              paddingHorizontal: 10,
              height: 26,
              borderRadius: radius.pill,
              backgroundColor: c.trophySoft,
              justifyContent: 'center',
            }}
          >
            <Text variant="caption" weight="700">
              {streak}
            </Text>
          </View>
        ) : null}
      </View>
      {earlier ? (
        <Text variant="caption" color={c.text2}>
          {earlier}
        </Text>
      ) : null}
      <View style={{ gap: 2 }}>
        <Text variant="headline">Who wins?</Text>
        <Text variant="label" weight="400" color={c.text2}>
          {matchupLine(featured)}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[featured.away, featured.home].map((team) => {
          const mine = picked?.id === team.id
          return (
            <Pressable
              key={team.id}
              testID={`call-it-${team.ticker}`}
              accessibilityRole="button"
              accessibilityLabel={`${team.fullName}${mine ? ', your pick' : ''}`}
              accessibilityState={{ selected: mine, disabled: locked || busy }}
              disabled={locked || busy}
              onPress={() => void call(team)}
              style={({ pressed }) => ({
                flex: 1,
                alignItems: 'center',
                gap: 6,
                paddingVertical: 12,
                borderRadius: radius.card,
                backgroundColor: c.bg,
                borderWidth: mine ? 2 : 1,
                borderColor: mine ? c.ink : c.line,
                opacity: pressed ? 0.7 : locked && !mine ? 0.5 : 1,
              })}
            >
              <TeamTile
                ticker={team.ticker}
                color={team.color}
                secondary={team.secondary}
                league={team.league}
                size={44}
              />
              <Text
                variant="label"
                weight={mine ? '700' : '600'}
                numberOfLines={1}
              >
                {team.name}
              </Text>
            </Pressable>
          )
        })}
      </View>
      {busy ? (
        <ActivityIndicator color={c.text} />
      ) : status ? (
        <Text variant="caption" weight="600">
          {status}
        </Text>
      ) : null}
      {hint ? (
        <Text variant="caption" color={c.text2}>
          {hint}
        </Text>
      ) : null}
      {error ? (
        <Text variant="caption" color={c.loss} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  )
}

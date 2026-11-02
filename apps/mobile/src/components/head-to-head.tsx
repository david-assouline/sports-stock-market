import { formatPercent, radius } from '@sporty/brand'
import { router } from 'expo-router'
import { useState } from 'react'
import { Alert, Pressable, View } from 'react-native'

import { Button } from '@/components/form'
import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { trackEvent } from '@/lib/analytics'
import {
  challengeFriend,
  duelLeader,
  recordLabel,
  respondDuel,
  useDuelRecord,
  useMyDuels,
  type Duel,
  type DuelRecord,
} from '@/lib/duels'
import { useTheme } from '@/theme/theme'

/** Ranks: this week's head-to-heads with friends, and last week's results. */
export function HeadToHeadCard() {
  const { c } = useTheme()
  const duels = useMyDuels()
  const d = duels.data
  if (!d) return null
  // Nothing this week or last: say where challenges start.
  if (d.duels.length === 0)
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Head-to-head. Challenge a friend from their profile. Find players"
        onPress={() => router.push('/players/search')}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          padding: 14,
          borderRadius: radius.card,
          backgroundColor: c.surface,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="label" weight="700">
            Head-to-head
          </Text>
          <Text variant="caption" color={c.text2}>
            Challenge a friend from their profile. One week, biggest % gain
            wins.
          </Text>
        </View>
        <Icon name="chevron-right" size={18} color={c.text3} />
      </Pressable>
    )
  return (
    <HeadToHeadView
      duels={d.duels}
      record={d.record}
      weekStart={d.weekStart}
      onChange={duels.refresh}
    />
  )
}

export function HeadToHeadView({
  duels,
  record,
  weekStart,
  onChange,
}: {
  duels: Duel[]
  record: DuelRecord
  weekStart: string
  onChange: () => Promise<void>
}) {
  const { c } = useTheme()
  const thisWeek = duels.filter((x) => x.weekStart === weekStart)
  const lastWeek = duels.filter((x) => x.weekStart !== weekStart)
  const rec = recordLabel(record)
  return (
    <View
      style={{
        borderRadius: radius.card,
        backgroundColor: c.surface,
        padding: 16,
        gap: 14,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Text variant="label" weight="700" style={{ flex: 1 }}>
          Head-to-head
        </Text>
        {rec ? (
          <Text variant="caption" color={c.text3}>
            Your record {rec}
          </Text>
        ) : null}
      </View>
      {thisWeek.map((x) => (
        <DuelRow key={x.id} duel={x} onChange={onChange} />
      ))}
      {lastWeek.length > 0 ? (
        <Text variant="overline" color={c.text3}>
          Last week
        </Text>
      ) : null}
      {lastWeek.map((x) => (
        <DuelRow key={x.id} duel={x} onChange={onChange} />
      ))}
    </View>
  )
}

function DuelRow({
  duel: x,
  onChange,
}: {
  duel: Duel
  onChange: () => Promise<void>
}) {
  const { c } = useTheme()
  const [busy, setBusy] = useState(false)
  const answer = (accept: boolean) => {
    setBusy(true)
    respondDuel(x.id, accept)
      .then(() => {
        void trackEvent({ name: 'duel_answered', accepted: accept })
        return onChange()
      })
      .catch((e: unknown) =>
        Alert.alert(
          'Could not answer',
          e instanceof Error ? e.message : 'Try again.'
        )
      )
      .finally(() => setBusy(false))
  }
  const openFriend = () =>
    router.push({ pathname: '/players/[id]', params: { id: x.friendId } })

  if (x.status === 'pending')
    return (
      <View style={{ gap: 8 }}>
        <Pressable accessibilityRole="button" onPress={openFriend}>
          <Text variant="body">
            {x.incoming
              ? `${x.friend} challenged you to this week's head-to-head.`
              : `Waiting for ${x.friend} to accept.`}
          </Text>
        </Pressable>
        {x.incoming ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Button label="Accept" busy={busy} onPress={() => answer(true)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label="Not this week"
                variant="secondary"
                disabled={busy}
                onPress={() => answer(false)}
              />
            </View>
          </View>
        ) : null}
      </View>
    )

  const leader = duelLeader(x)
  const pct = (v: number | null) => (v === null ? '—' : formatPercent(v))
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${x.result ? `${resultWord(x.result)} against` : 'Against'} ${x.friend}: you ${pct(x.myPct)}, ${x.friend} ${pct(x.theirPct)}`}
      onPress={openFriend}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
    >
      <ResultMark result={x.result} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label" numberOfLines={1}>
          vs {x.friend}
        </Text>
        <Text variant="caption" color={c.text3}>
          {x.result
            ? 'Final'
            : leader === 'even'
              ? 'Level'
              : leader === 'me'
                ? 'You lead'
                : `${x.friend} leads`}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Text variant="label" weight={leader === 'me' ? '800' : '500'}>
          You {pct(x.myPct)}
        </Text>
        <Text
          variant="caption"
          weight={leader === 'them' ? '800' : '500'}
          color={c.text2}
        >
          {x.friend.length > 12 ? 'Them' : x.friend} {pct(x.theirPct)}
        </Text>
      </View>
    </Pressable>
  )
}

const resultWord = (r: NonNullable<Duel['result']>) =>
  r === 'won' ? 'Won' : r === 'lost' ? 'Lost' : 'Tied'

/** W in trophy yellow (head-to-head is the game layer); L and T stay quiet. */
function ResultMark({ result }: { result: Duel['result'] }) {
  const { c } = useTheme()
  const won = result === 'won'
  return (
    <View
      style={{
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: won ? c.trophy : c.bg,
      }}
    >
      <Text variant="label" weight="800" color={won ? c.onTrophy : c.text3}>
        {result === 'won'
          ? 'W'
          : result === 'lost'
            ? 'L'
            : result === 'tie'
              ? 'T'
              : '•'}
      </Text>
    </View>
  )
}

/** Player profile: their head-to-head record and a challenge for friends. */
export function DuelProfileSection({
  userId,
  username,
  isMe,
  mutual,
}: {
  userId: string
  username: string
  isMe: boolean
  /** Following each other: only friends can be challenged. */
  mutual: boolean
}) {
  const { c } = useTheme()
  const record = useDuelRecord(userId)
  const mine = useMyDuels(!isMe && mutual)
  const [busy, setBusy] = useState(false)
  const rec = record.data ? recordLabel(record.data) : null
  const thisWeek = mine.data?.duels.find(
    (d) => d.friendId === userId && d.weekStart === mine.data?.weekStart
  )
  const canChallenge = !isMe && mutual && !!mine.data && !thisWeek
  if (!rec && !canChallenge && !thisWeek) return null

  const challenge = () => {
    setBusy(true)
    challengeFriend(userId)
      .then(() => {
        void trackEvent({ name: 'duel_challenged' })
        return mine.refresh()
      })
      .catch((e: unknown) =>
        Alert.alert(
          'Could not challenge',
          e instanceof Error ? e.message : 'Try again.'
        )
      )
      .finally(() => setBusy(false))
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
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Text variant="label" weight="700" style={{ flex: 1 }}>
          Head-to-head
        </Text>
        {rec ? (
          <Text variant="caption" color={c.text3}>
            {isMe ? 'Your' : `${username}'s`} record {rec}
          </Text>
        ) : null}
      </View>
      {canChallenge ? (
        <>
          <Text variant="caption" color={c.text2}>
            One week, biggest % gain wins. Bragging rights only.
          </Text>
          <Button
            label={`Challenge ${username}`}
            variant="secondary"
            busy={busy}
            onPress={challenge}
          />
        </>
      ) : thisWeek ? (
        <DuelRow duel={thisWeek} onChange={mine.refresh} />
      ) : null}
    </View>
  )
}

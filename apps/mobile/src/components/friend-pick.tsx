import { radius, rarityFor, RARITIES } from '@sporty/brand'
import * as Haptics from 'expo-haptics'
import { useState } from 'react'
import { ActivityIndicator, Modal, Pressable, View } from 'react-native'

import { Coins } from '@/components/coin'
import { Icon } from '@/components/icon'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import {
  useGame,
  type DailyShare,
  type FriendPickOffer,
  type PickTeam,
} from '@/lib/game'
import { errorMessage, supabase } from '@/lib/supabase'
import { useTheme } from '@/theme/theme'

const tierLabel = (tier: string) =>
  RARITIES.find((r) => r.key === tier)?.label ?? 'Elite'

/** Home: a followed player's Elite+ pull, one free pick of five. */
export function FriendPickCard() {
  const { c } = useTheme()
  const offer = useGame().data?.friend_pick
  const [open, setOpen] = useState(false)
  if (!offer) return null
  return (
    <>
      <Pressable
        testID="friend-pick-card"
        accessibilityRole="button"
        accessibilityLabel={`${offer.from.username} pulled ${tierLabel(offer.tier)}. Pick 1 of 5`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          padding: 16,
          borderRadius: radius.card,
          backgroundColor: c.trophySoft,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Icon name="gift" size={22} color={c.text} />
        <Text
          variant="label"
          weight="700"
          style={{ flex: 1 }}
          numberOfLines={2}
        >
          {`${offer.from.username} pulled ${tierLabel(offer.tier)}. Pick 1 of 5.`}
        </Text>
        <View
          style={{
            paddingHorizontal: 16,
            height: 36,
            borderRadius: radius.pill,
            backgroundColor: c.ink,
            justifyContent: 'center',
          }}
        >
          <Text variant="label" weight="700" color={c.onInk}>
            Pick
          </Text>
        </View>
      </Pressable>
      {open ? (
        <FriendPickSheet offer={offer} onClose={() => setOpen(false)} />
      ) : null}
    </>
  )
}

interface PickResult {
  slot: number
  share: DailyShare
  slots: PickTeam[]
}

function FriendPickSheet({
  offer,
  onClose,
}: {
  offer: FriendPickOffer
  onClose: () => void
}) {
  const { c } = useTheme()
  const game = useGame()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<PickResult | null>(null)
  const pick = async (slot: number) => {
    if (busy || result) return
    setBusy(true)
    setError(null)
    void Haptics.selectionAsync().catch(() => {})
    try {
      const { data, error } = await supabase.rpc('take_friend_pick', {
        p_offer: offer.id,
        p_slot: slot,
      })
      if (error) throw error
      setResult(data as PickResult)
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {})
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  const close = () => {
    if (result) void game.refresh()
    onClose()
  }
  const cards = result?.slots ?? Array.from({ length: 5 }, () => null)
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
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
            gap: 18,
          }}
        >
          <Text variant="overline" color={c.text3} align="center">
            Friend pick
          </Text>
          <Text variant="title" weight="800" align="center">
            {result
              ? `You got 1 ${result.share.teamName} share`
              : `One of these is ${offer.from.username}’s ${tierLabel(offer.tier)}.`}
          </Text>
          {result ? (
            <View style={{ alignItems: 'center' }}>
              <Coins value={result.share.value} variant="title" weight="700" />
            </View>
          ) : (
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'center',
                gap: 8,
              }}
              accessible
              accessibilityLabel={`In the pick: ${offer.teams.map((t) => t.teamName).join(', ')}`}
            >
              {offer.teams.map((t) => (
                <TeamTile
                  key={t.ticker}
                  ticker={t.ticker}
                  color={t.color}
                  secondary={t.secondary}
                  league={t.league}
                  size={40}
                />
              ))}
            </View>
          )}
          <View
            style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}
          >
            {cards.map((team, i) => {
              const picked = result?.slot === i
              const tier =
                team?.price !== undefined ? rarityFor(team.price) : null
              return (
                <Pressable
                  key={i}
                  testID={`friend-pick-${i}`}
                  accessibilityRole="button"
                  accessibilityLabel={
                    team
                      ? `${team.teamName}${picked ? ', yours' : ''}`
                      : `Card ${i + 1}`
                  }
                  disabled={busy || !!result}
                  onPress={() => void pick(i)}
                  style={{
                    width: 52,
                    height: 72,
                    borderRadius: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: team ? c.surface : c.trophySoft,
                    borderWidth: picked
                      ? 2.5
                      : tier && tier.level >= 3
                        ? 1.5
                        : 0,
                    borderColor: picked
                      ? c.trophy
                      : (tier?.color ?? 'transparent'),
                    opacity: result && !picked ? 0.45 : 1,
                  }}
                >
                  {team ? (
                    <TeamTile
                      ticker={team.ticker}
                      color={team.color}
                      secondary={team.secondary}
                      league={team.league}
                      size={36}
                    />
                  ) : (
                    <Text variant="headline" weight="800" color={c.trophy}>
                      ?
                    </Text>
                  )}
                </Pressable>
              )
            })}
          </View>
          {!result ? (
            <Text variant="caption" color={c.text2} align="center">
              {busy ? ' ' : 'Tap a card. Each one is 1 in 5.'}
            </Text>
          ) : null}
          {busy ? <ActivityIndicator color={c.text} /> : null}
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
            accessibilityRole="button"
            accessibilityLabel={result ? 'Done' : 'Later'}
            onPress={close}
            style={{
              minHeight: 52,
              backgroundColor: result ? c.ink : 'transparent',
              borderRadius: radius.button,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text
              variant="label"
              weight="700"
              color={result ? c.onInk : c.text}
            >
              {result ? 'Done' : 'Later'}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  )
}

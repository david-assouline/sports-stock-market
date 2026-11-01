import { radius } from '@sporty/brand'
import { useState } from 'react'
import { Modal, ScrollView, View } from 'react-native'

import { DailyShareReveal } from '@/components/daily-share-reveal'
import { Button } from '@/components/form'
import { Icon } from '@/components/icon'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import { useGuestGift } from '@/lib/guest-gift'
import { useRequireAccount } from '@/lib/return-to'
import { useTheme } from '@/theme/theme'

/**
 * A guest's first gift on Market. The server draws and holds the team; it
 * becomes theirs when they create an account.
 */
export function GuestGiftCard() {
  const { c } = useTheme()
  const { gift, busy, error, draw, reveal } = useGuestGift(true)
  const requireAccount = useRequireAccount('gift')
  const [opening, setOpening] = useState(false)
  const share = gift?.share
  const signUp = () => requireAccount('/', 'create')

  const open = async () => {
    const drawn = share ? gift : await draw()
    if (drawn?.share) setOpening(true)
  }
  const close = () => {
    setOpening(false)
    void reveal()
  }

  return (
    <>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14,
          padding: 16,
          borderRadius: radius.card,
          backgroundColor: c.trophySoft,
        }}
      >
        {share && gift?.revealed ? (
          <TeamTile
            ticker={share.ticker}
            color={share.color}
            secondary={share.secondary}
            league={share.league}
            size={40}
          />
        ) : (
          <Icon name="gift" size={26} color={c.text} />
        )}
        <Text variant="label" weight="700" style={{ flex: 1 }}>
          {share && gift?.revealed
            ? `Sign up to keep your ${share.teamName} share`
            : 'Your share is ready'}
        </Text>
        <Button
          label={share && gift?.revealed ? 'Sign up' : 'Open'}
          busy={busy}
          onPress={() => (share && gift?.revealed ? signUp() : void open())}
        />
      </View>
      {error ? (
        <Text variant="caption" color={c.loss} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <Modal
        visible={opening && !!share}
        transparent
        animationType="fade"
        // Backing out before the reel stops keeps the gift unopened.
        onRequestClose={() => setOpening(false)}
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
              {share ? (
                <DailyShareReveal
                  share={share}
                  kind="guest"
                  busy={false}
                  error={null}
                  primaryLabel="Sign up to keep it"
                  onContinue={close}
                  onViewTeam={() => {
                    close()
                    signUp()
                  }}
                />
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  )
}

import { formatCoins, formatCoinsText, radius } from '@sporty/brand'
import { useState } from 'react'
import { Pressable, Share, TextInput, View } from 'react-native'

import { Text } from '@/components/text'
import { BackHeader, Screen, StateNote } from '@/components/ui'
import {
  inviteMessage,
  normalizeInviteCode,
  redeemReferralCode,
  sendEmailInvite,
  setPendingInvite,
  useMyReferral,
  usePendingInvite,
} from '@/lib/social'
import { sansFamily } from '@/theme/fonts'
import { useTheme } from '@/theme/theme'

export default function InviteScreen() {
  const { c, mode } = useTheme()
  const referral = useMyReferral()
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const pending = usePendingInvite()
  const [typedCode, setTypedCode] = useState<string | null>(null)
  const code = typedCode ?? pending ?? ''
  const [redeeming, setRedeeming] = useState(false)
  const applyCode = async () => {
    setRedeeming(true)
    setNotice(null)
    try {
      const result = await redeemReferralCode(code)
      setPendingInvite(null)
      setTypedCode('')
      setNotice(
        result.status === 'COMPLETED'
          ? `You joined ${result.referrer_username}’s invite. Your 100 SC bonus is in.`
          : `You joined ${result.referrer_username}’s invite. Your bonus arrives after your first trade.`
      )
      await referral.refresh()
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : 'Could not apply the code.'
      )
    } finally {
      setRedeeming(false)
    }
  }

  const share = async () => {
    if (!referral.data || sharing) return
    setSharing(true)
    setNotice(null)
    try {
      await Share.share({ message: inviteMessage(referral.data.code) })
    } catch {
      setNotice('Could not share the invite. Try again.')
    } finally {
      setSharing(false)
    }
  }

  const send = async () => {
    setNotice(null)
    setSending(true)
    try {
      await sendEmailInvite(email)
      setEmail('')
      setNotice('Invite sent.')
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : 'Could not send invite.'
      )
    } finally {
      setSending(false)
    }
  }

  const canSend = /^\S+@\S+\.\S+$/.test(email) && !sending
  return (
    <Screen refreshing={referral.refreshing} onRefresh={referral.refresh}>
      <BackHeader />
      <View style={{ gap: 8 }}>
        <Text
          variant="title"
          weight="800"
          style={{ fontSize: 36, lineHeight: 42, letterSpacing: -1.1 }}
        >
          Bring your people.
        </Text>
        <Text variant="body" color={c.text2}>
          You both get {formatCoins(100)} Sporty Coins after their first trade.
        </Text>
      </View>

      <StateNote
        loading={referral.loading}
        error={referral.error}
        onRetry={() => void referral.refresh()}
        retrying={referral.refreshing}
        stale={referral.data !== undefined}
      />
      {referral.data ? (
        <>
          <View
            style={{
              borderRadius: radius.card,
              backgroundColor: c.surface,
              padding: 18,
              gap: 8,
            }}
          >
            <Text variant="caption" color={c.text3}>
              Your invite code
            </Text>
            <Text variant="display" weight="800" style={{ letterSpacing: 4 }}>
              {referral.data.code}
            </Text>
            <Text variant="caption" color={c.text2}>
              {referral.data.completed} joined ·{' '}
              {formatCoinsText(referral.data.earned)} earned
            </Text>
          </View>

          <PressableButton
            label={sharing ? 'Opening share…' : 'Share invite'}
            onPress={share}
            disabled={sharing}
          />

          {referral.data.canRedeem ? (
            <View style={{ gap: 10 }}>
              <Text variant="headline">Have a friend’s code?</Text>
              <TextInput
                keyboardAppearance={mode}
                selectionColor={c.text}
                value={code}
                onChangeText={(value) =>
                  setTypedCode(normalizeInviteCode(value))
                }
                placeholder="6-character invite code"
                placeholderTextColor={c.text3}
                accessibilityLabel="Friend’s invite code"
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={6}
                style={{
                  height: 52,
                  paddingHorizontal: 16,
                  borderRadius: 14,
                  backgroundColor: c.surface,
                  color: c.text,
                  fontFamily: sansFamily('400'),
                  fontSize: 16,
                }}
              />
              <PressableButton
                label={redeeming ? 'Applying…' : 'Apply code'}
                onPress={applyCode}
                disabled={redeeming || code.length !== 6}
              />
            </View>
          ) : null}

          <View style={{ gap: 10 }}>
            <Text variant="headline">Email an invite</Text>
            <TextInput
              keyboardAppearance={mode}
              selectionColor={c.text}
              value={email}
              onChangeText={setEmail}
              placeholder="Friend’s email"
              placeholderTextColor={c.text3}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
              accessibilityLabel="Friend’s email"
              style={{
                height: 52,
                borderRadius: 14,
                backgroundColor: c.surface,
                paddingHorizontal: 16,
                fontFamily: sansFamily('400'),
                fontSize: 16,
                color: c.text,
              }}
            />
            <PressableButton
              label={sending ? 'Sending…' : 'Send email invite'}
              onPress={send}
              disabled={!canSend}
            />
            {notice ? (
              <Text
                variant="caption"
                color={
                  notice === 'Invite sent.' || notice.startsWith('You joined')
                    ? c.gain
                    : c.loss
                }
              >
                {notice}
              </Text>
            ) : null}
          </View>
        </>
      ) : null}
    </Screen>
  )
}

function PressableButton({
  label,
  onPress,
  disabled,
}: {
  label: string
  onPress: () => void
  disabled?: boolean
}) {
  const { c } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={{
        height: 54,
        borderRadius: radius.button,
        backgroundColor: c.ink,
        opacity: disabled ? 0.45 : 1,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text variant="label" weight="700" color={c.onInk}>
        {label}
      </Text>
    </Pressable>
  )
}

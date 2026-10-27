import { radius } from '@sporty/brand'
import { useState } from 'react'
import { Share, View } from 'react-native'

import { Coins } from '@/components/coin'
import { Button, TextField } from '@/components/form'
import { InviteShare } from '@/components/invite-share'
import { Text } from '@/components/text'
import { BackHeader, Screen, StateNote } from '@/components/ui'
import {
  INVITE_GIFT_SHARES,
  inviteMessage,
  normalizeInviteCode,
  redeemReferralCode,
  sendEmailInvite,
  setPendingInvite,
  useInviteShare,
  useMyReferral,
  usePendingInvite,
} from '@/lib/social'
import { trackEvent } from '@/lib/analytics'
import { redeemNotice } from '@/lib/invite-share'
import { useTheme } from '@/theme/theme'

interface Notice {
  ok: boolean
  text: string
  /** Bonus amount shown with the coin glyph after the text. */
}

export default function InviteScreen() {
  const { c } = useTheme()
  const referral = useMyReferral()
  const inviteShare = useInviteShare()
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [sharing, setSharing] = useState(false)
  // Each section reports its own outcome next to its own button.
  const [shareNotice, setShareNotice] = useState<Notice | null>(null)
  const [codeNotice, setCodeNotice] = useState<Notice | null>(null)
  const [emailNotice, setEmailNotice] = useState<Notice | null>(null)
  const pending = usePendingInvite()
  const [typedCode, setTypedCode] = useState<string | null>(null)
  const code = typedCode ?? pending ?? ''
  const [redeeming, setRedeeming] = useState(false)
  const applyCode = async () => {
    if (redeeming || code.length !== 6) return
    setRedeeming(true)
    setCodeNotice(null)
    try {
      const source = typedCode === null && pending ? 'link' : 'code'
      const result = await redeemReferralCode(code)
      void trackEvent({
        name: 'invite_redeemed',
        source,
        status: result.status === 'COMPLETED' ? 'completed' : 'pending',
      })
      setPendingInvite(null)
      setTypedCode('')
      setCodeNotice({
        ok: true,
        text: redeemNotice(
          result.referrer_username,
          INVITE_GIFT_SHARES,
          result.invite_share?.teamName
        ),
      })
      await referral.refresh()
    } catch (error) {
      setCodeNotice({
        ok: false,
        text:
          error instanceof Error ? error.message : 'Could not apply the code.',
      })
    } finally {
      setRedeeming(false)
    }
  }

  const share = async () => {
    if (!referral.data || sharing) return
    setSharing(true)
    setShareNotice(null)
    try {
      const shared = await Share.share({
        message: inviteMessage(
          referral.data.code,
          inviteShare.data?.held?.name
        ),
      })
      // A dismissed sheet is not an invite (Android always reports shared).
      if (shared.action === Share.sharedAction)
        void trackEvent({ name: 'invite_shared', method: 'share_sheet' })
    } catch {
      setShareNotice({
        ok: false,
        text: 'Could not share the invite. Try again.',
      })
    } finally {
      setSharing(false)
    }
  }

  const send = async () => {
    if (!canSend) return
    setEmailNotice(null)
    setSending(true)
    try {
      await sendEmailInvite(email)
      void trackEvent({ name: 'invite_shared', method: 'email' })
      setEmail('')
      setEmailNotice({ ok: true, text: 'Invite sent.' })
    } catch (error) {
      setEmailNotice({
        ok: false,
        text: error instanceof Error ? error.message : 'Could not send invite.',
      })
    } finally {
      setSending(false)
    }
  }

  const canSend = /^\S+@\S+\.\S+$/.test(email) && !sending
  return (
    <Screen
      refreshing={referral.refreshing}
      onRefresh={async () => {
        await Promise.all([referral.refresh(), inviteShare.refresh()])
      }}
    >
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
          Friends get {INVITE_GIFT_SHARES} free shares when they join. You get{' '}
          {INVITE_GIFT_SHARES} after their first trade.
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
            <Text variant="overline" color={c.text3}>
              Your invite code
            </Text>
            <Text
              variant="title"
              weight="700"
              mono
              selectable
              style={{ fontSize: 40, lineHeight: 48, letterSpacing: 6 }}
            >
              {referral.data.code}
            </Text>
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <Text variant="caption" color={c.text2}>
                {referral.data.completed} joined ·
              </Text>
              <Coins
                value={referral.data.earned}
                variant="caption"
                color={c.text2}
              />
              <Text variant="caption" color={c.text2}>
                earned
              </Text>
            </View>
          </View>

          <InviteShare query={inviteShare} />

          <Button label="Share invite" onPress={share} busy={sharing} />
          <NoticeLine notice={shareNotice} />

          {referral.data.canRedeem ? (
            <View style={{ gap: 10 }}>
              <Text variant="headline">Have a friend’s code?</Text>
              <TextField
                value={code}
                onChangeText={(value) =>
                  setTypedCode(normalizeInviteCode(value))
                }
                placeholder="6-character invite code"
                accessibilityLabel="Friend’s invite code"
                autoCapitalize="characters"
                autoCorrect={false}
                spellCheck={false}
                maxLength={6}
                returnKeyType="go"
                onSubmitEditing={() => void applyCode()}
              />
              <Button
                label="Apply code"
                variant="secondary"
                onPress={applyCode}
                busy={redeeming}
                disabled={code.length !== 6}
              />
              <NoticeLine notice={codeNotice} />
            </View>
          ) : null}

          <View style={{ gap: 10 }}>
            <Text variant="headline">Email an invite</Text>
            <TextField
              value={email}
              onChangeText={setEmail}
              placeholder="Friend’s email"
              accessibilityLabel="Friend’s email"
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              autoComplete="off"
              keyboardType="email-address"
              textContentType="emailAddress"
              returnKeyType="send"
              onSubmitEditing={() => void send()}
            />
            <Button
              label="Send email invite"
              variant="secondary"
              onPress={send}
              busy={sending}
              disabled={!canSend}
            />
            <NoticeLine notice={emailNotice} />
          </View>
        </>
      ) : null}
    </Screen>
  )
}

function NoticeLine({ notice }: { notice: Notice | null }) {
  const { c } = useTheme()
  if (!notice) return null
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 4,
      }}
    >
      <Text variant="body" color={notice.ok ? c.text : c.loss}>
        {notice.text}
      </Text>
    </View>
  )
}

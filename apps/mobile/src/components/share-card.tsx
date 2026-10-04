import * as Sharing from 'expo-sharing'
import { useRef, useState, type ReactNode, type RefObject } from 'react'
import { Share, View } from 'react-native'
import { captureRef } from 'react-native-view-shot'

import { Coin } from '@/components/coin'
import { LineChart } from '@/components/line-chart'
import { Logo } from '@/components/logo'
import { Text } from '@/components/text'
import { trackEvent } from '@/lib/analytics'
import type { ShareCardKind } from '@/lib/analytics-events'

export const CARD_WIDTH = 360
export const CARD_HEIGHT = 450
const PAD = 28
export const INK = '#0C0E14'

/**
 * Capture an offscreen <ShareCard> to PNG and open the share sheet. Falls back
 * to a plain-text share when image sharing isn't available.
 */
export function useShareCard(kind: ShareCardKind) {
  const ref = useRef<View>(null)
  const [sharing, setSharing] = useState(false)

  const share = async (fallbackMessage: string) => {
    if (sharing) return
    setSharing(true)
    try {
      const uri = await captureRef(ref, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
      })
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          UTI: 'public.png',
          dialogTitle: 'Share',
        })
      } else {
        await Share.share({ message: fallbackMessage, url: uri })
      }
      // expo-sharing cannot tell a completed share from a dismissed sheet, so
      // this counts share sheets opened with the card.
      void trackEvent({ name: 'share_card_shared', card: kind })
    } catch (e) {
      console.warn('[share-card] image share failed', e)
      await Share.share({ message: fallbackMessage }).catch(() => {})
    } finally {
      setSharing(false)
    }
  }

  return { ref, share, sharing }
}

/**
 * Fixed-size 4:5 card, laid out offscreen so it never shows in the UI. Brand
 * header, your content, sportystocks.com footer. White type on `background`.
 */
export function ShareCard({
  cardRef,
  background,
  children,
}: {
  cardRef: RefObject<View | null>
  /** Ink (#0C0E14) gets the full two-tone logo; team colors get the flat mark. */
  background: string
  children: ReactNode
}) {
  const isInk = background.toUpperCase() === INK
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', left: -10_000, top: 0 }}
    >
      <View
        ref={cardRef}
        collapsable={false}
        style={{
          width: CARD_WIDTH,
          height: CARD_HEIGHT,
          backgroundColor: background,
          padding: PAD,
          justifyContent: 'space-between',
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {isInk ? <Logo size={28} /> : <Coin size={28} color="#FFFFFF" />}
          <Text variant="label" weight="800" color="#FFFFFF">
            Sporty Stocks
          </Text>
        </View>
        <View style={{ gap: 10 }}>{children}</View>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Text variant="mono" color="rgba(255,255,255,0.8)">
            sportystocks.com
          </Text>
        </View>
      </View>
    </View>
  )
}

/** Big white headline number used on every card. */
export function CardHeadline({ children }: { children: ReactNode }) {
  return (
    <Text
      variant="display"
      weight="800"
      color="#FFFFFF"
      style={{ fontSize: 64, lineHeight: 70 }}
      numberOfLines={1}
      adjustsFontSizeToFit
    >
      {children}
    </Text>
  )
}

export function CardSparkline({ data }: { data: number[] }) {
  if (data.length < 2) return null
  return (
    <LineChart
      data={data}
      width={CARD_WIDTH - PAD * 2}
      height={72}
      color="#FFFFFF"
    />
  )
}

import { radius } from '@sporty/brand'
import { useState } from 'react'
import { View } from 'react-native'

import { Button } from '@/components/form'
import { PortfolioOrderSheet } from '@/components/portfolio-order-sheet'
import { Text } from '@/components/text'
import { showStarterPortfolio, STARTER_BUDGET } from '@/lib/portfolio-order'
import { useTheme } from '@/theme/theme'

/**
 * Home card for players with coins waiting and almost no teams: one line and
 * one button that opens the starter portfolio preview. Renders nothing unless
 * showStarterPortfolio() says so. Pass the numbers Home already has.
 */
export function StarterPortfolioCard({
  balance,
  holdingsValue,
  onBought,
}: {
  balance: number
  holdingsValue: number
  /** Refresh Home's portfolio after the order is confirmed. */
  onBought?: () => void
}) {
  const { c } = useTheme()
  const [open, setOpen] = useState(false)
  // Keep the sheet mounted through its result screen even once the card
  // would hide (the purchase raises holdings above the threshold).
  const [showing, setShowing] = useState(false)
  const visible = showStarterPortfolio({ balance, holdingsValue })
  if (!visible && !showing) return null

  return (
    <>
      {visible ? (
        <View
          style={{
            borderRadius: radius.card,
            backgroundColor: c.surface,
            padding: 16,
            gap: 12,
          }}
        >
          <Text variant="label" weight="700">
            Put {STARTER_BUDGET} coins to work
          </Text>
          <Button
            label="Build my portfolio"
            onPress={() => {
              setShowing(true)
              setOpen(true)
            }}
          />
        </View>
      ) : null}
      <PortfolioOrderSheet
        source={{ kind: 'starter' }}
        visible={open}
        preferredBudget={STARTER_BUDGET}
        onClose={() => {
          setOpen(false)
          setShowing(false)
        }}
        onBought={onBought}
      />
    </>
  )
}

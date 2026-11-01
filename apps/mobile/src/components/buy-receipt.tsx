import { CHAMPION_PAYOUT_PER_SHARE, radius } from '@sporty/brand'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Coins } from '@/components/coin'
import { Button } from '@/components/form'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import type { MarketTeam } from '@/lib/queries'
import { useTheme } from '@/theme/theme'

/** After a buy: what was bought and what it pays if the team wins it all. */
export function BuyReceipt({
  team,
  qty,
  cost,
  owned,
  onDone,
}: {
  team: MarketTeam
  qty: number
  cost: number
  /** Shares held after this buy. */
  owned: number
  onDone: () => void
}) {
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <View
      style={{
        flex: 1,
        padding: 22,
        paddingTop: 40,
        paddingBottom: insets.bottom + 16,
        backgroundColor: c.bg,
        gap: 14,
        alignItems: 'center',
      }}
    >
      <TeamTile
        ticker={team.ticker}
        color={team.color}
        league={team.league}
        secondary={team.secondaryColor}
        size={64}
      />
      <Text variant="overline" color={c.text3}>
        Bought · {team.ticker}
      </Text>
      <Text variant="title" align="center" accessibilityRole="header">
        You&apos;re backing the {team.teamName}.
      </Text>
      <View
        style={{
          width: '100%',
          borderRadius: radius.card,
          backgroundColor: c.surface,
          padding: 16,
          gap: 12,
        }}
      >
        <ReceiptLine label={`${qty} ${qty === 1 ? 'share' : 'shares'}`}>
          <Coins value={cost} variant="label" decimals={2} />
        </ReceiptLine>
        <ReceiptLine label="Pays if they win it all">
          <Coins
            value={qty * CHAMPION_PAYOUT_PER_SHARE}
            variant="label"
            decimals={0}
          />
        </ReceiptLine>
        {owned > qty ? (
          <ReceiptLine label="You now own">
            <Text variant="label">
              {owned} {owned === 1 ? 'share' : 'shares'}
            </Text>
          </ReceiptLine>
        ) : null}
      </View>
      <Text variant="caption" color={c.text3} align="center">
        The price moves with their championship odds. Sell when you like,
        outside game time.
      </Text>
      <View style={{ marginTop: 'auto', width: '100%' }}>
        <Button label="Done" onPress={onDone} />
      </View>
    </View>
  )
}

function ReceiptLine({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  const { c } = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Text variant="body" color={c.text2} style={{ flex: 1 }}>
        {label}
      </Text>
      {children}
    </View>
  )
}

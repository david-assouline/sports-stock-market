import { formatPercent, radius, unrealizedPnl } from '@sporty/brand'
import { View } from 'react-native'

import { ActivityLinks } from '@/components/activity-links'
import { Coins } from '@/components/coin'
import { Text } from '@/components/text'
import { ChangeChip, StateNote } from '@/components/ui'
import type { InvestingSummary } from '@/lib/investing'
import type { QueryState } from '@/lib/queries'
import { useTheme } from '@/theme/theme'

/**
 * Balance, invested, unrealized and realized P&L in one 2×2 card,
 * with the trade history / season results rows underneath.
 */
export function PerformanceCard({
  balance,
  invested,
  cost,
  realized,
  userId,
}: {
  /** Coins not in any team. */
  balance: number
  /** Current value of all held teams. */
  invested: number
  /** Total cost basis of all held teams. */
  cost: number
  realized: QueryState<InvestingSummary>
  /** Another player's id; omit for the signed-in user. */
  userId?: string
}) {
  const { c } = useTheme()
  const open = unrealizedPnl(invested, cost)
  const r = realized.data

  return (
    <View
      style={{
        backgroundColor: c.surface,
        borderRadius: radius.card,
        padding: 16,
        gap: 14,
      }}
    >
      <Text variant="overline" color={c.text3}>
        Performance
      </Text>

      <View style={{ gap: 16 }}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Cell label="Available" value={balance} />
          <Cell label="Invested" value={invested} />
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Cell
            label="Unrealized"
            value={open.amount}
            signed
            pct={open.percent}
          />
          <Cell
            label="Realized"
            value={r?.amount ?? null}
            signed
            pct={r && r.cost > 0 ? (r.amount / r.cost) * 100 : null}
          />
        </View>
      </View>

      {r ? (
        <Text variant="caption" color={c.text3} numberOfLines={1}>
          Realized since{' '}
          {new Date(r.since).toLocaleDateString(undefined, {
            month: 'short',
            year: 'numeric',
          })}
          {r.unknown ? ` · ${r.unknown} without cost basis left out` : ''}
        </Text>
      ) : null}
      {realized.error ? (
        <StateNote
          error={realized.error}
          stale={r !== undefined}
          onRetry={() => void realized.refresh()}
          retrying={realized.refreshing}
        />
      ) : null}

      <ActivityLinks userId={userId} bare />
    </View>
  )
}

function Cell({
  label,
  value,
  signed = false,
  pct,
}: {
  label: string
  /** null while loading. */
  value: number | null
  signed?: boolean
  pct?: number | null
}) {
  const { c } = useTheme()
  const color = !signed
    ? c.text
    : (value ?? 0) > 0
      ? c.gain
      : (value ?? 0) < 0
        ? c.loss
        : c.text
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <Text variant="overline" color={c.text3}>
        {label}
      </Text>
      {value === null ? (
        <Text variant="headline" color={c.text3}>
          —
        </Text>
      ) : (
        <Coins
          value={value}
          signed={signed}
          decimals={2}
          variant="headline"
          weight="700"
          color={color}
        />
      )}
      {pct === undefined ? null : pct !== null && Math.abs(pct) >= 0.005 ? (
        <ChangeChip pct={pct} />
      ) : (
        <Text variant="mono" color={c.text3}>
          {pct === null ? '—' : formatPercent(0)}
        </Text>
      )}
    </View>
  )
}

import { formatPercent, radius } from '@sporty/brand'
import { View } from 'react-native'
import { Coins } from '@/components/coin'
import { Text } from '@/components/text'
import { StateNote } from '@/components/ui'
import type { InvestingSummary } from '@/lib/investing'
import type { QueryState } from '@/lib/queries'
import { useTheme } from '@/theme/theme'

export function RealizedPnl({
  query,
}: {
  query: QueryState<InvestingSummary>
}) {
  const { c } = useTheme()
  const p = query.data
  if (!p)
    return (
      <StateNote
        loading={query.loading}
        error={query.error}
        onRetry={() => void query.refresh()}
        retrying={query.refreshing}
        stale={query.data !== undefined}
      />
    )
  const color = p.amount > 0 ? c.gain : p.amount < 0 ? c.loss : c.text2
  return (
    <View
      style={{
        backgroundColor: c.surface,
        borderRadius: radius.card,
        padding: 16,
        gap: 6,
      }}
    >
      {query.error ? (
        <StateNote
          error={query.error}
          stale
          onRetry={query.refresh}
          retrying={query.refreshing}
        />
      ) : null}
      <Text variant="overline" color={c.text3}>
        Realized P&amp;L
      </Text>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <Coins
          value={p.amount}
          signed
          decimals={2}
          variant="headline"
          color={color}
        />
        <Text variant="caption" color={color}>
          ({p.cost > 0 ? formatPercent((p.amount / p.cost) * 100) : '—'})
        </Text>
      </View>
      <Text variant="caption" color={c.text3} numberOfLines={1}>
        Since{' '}
        {new Date(p.since).toLocaleDateString(undefined, {
          month: 'short',
          year: 'numeric',
        })}
        {p.unknown ? ` · ${p.unknown} without cost basis left out` : ''}
      </Text>
    </View>
  )
}

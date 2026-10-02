import { formatPercent } from '@sporty/brand'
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
        borderRadius: 16,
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
      <Text variant="caption" color={c.text3}>
        Realized P&amp;L{p.unknown ? ' · recorded' : ''}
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
      <Text variant="caption" color={c.text3}>
        Sales + season settlements · since{' '}
        {new Date(p.since).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })}
      </Text>
      {p.unknown ? (
        <Text variant="caption" color={c.text3}>
          {p.unknown} result{p.unknown === 1 ? '' : 's'} excluded: cost basis
          unavailable.
        </Text>
      ) : null}
    </View>
  )
}

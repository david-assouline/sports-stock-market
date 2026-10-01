import { formatPercent, radius } from '@sporty/brand'
import { View } from 'react-native'

import { Coins } from '@/components/coin'
import { Text } from '@/components/text'
import { Screen, StateNote } from '@/components/ui'
import { useLeaderboard, type LeaderRow } from '@/lib/queries'
import { useTheme } from '@/theme/theme'

export default function RanksScreen() {
  const { c, mode } = useTheme()
  const board = useLeaderboard(50)
  const rows = board.data ?? []
  const top = rows.filter((r) => r.rank <= 50)
  const me = rows.find((r) => r.isMe)
  const podium = [top[1], top[0], top[2]]
  const heights = [80, 110, 64]
  // Podium order: index 1 of `podium` is first place. Ties share a rank number,
  // so styling goes by position, not rank.
  const isFirst = (i: number) => i === 1
  // Right after a fresh start everyone is level; a podium of ties means nothing.
  const level =
    top.length > 0 &&
    top.slice(0, 3).every((r) => r.totalValue === top[0]?.totalValue)

  const gainColor = (r: LeaderRow) => (r.gainPct >= 0 ? c.gain : c.loss)

  return (
    <Screen refreshing={board.refreshing} onRefresh={board.refresh}>
      <Text variant="title" weight="800">
        Ranks
      </Text>
      <Text variant="caption" color={c.text3}>
        Live: balance plus your teams at today&apos;s prices.
      </Text>

      <StateNote loading={board.loading} error={board.error} />

      {level ? (
        <StateNote empty="Everyone is level right now. Make a trade to start climbing." />
      ) : null}

      {top.length >= 3 && !level ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
          {podium.map((p, i) =>
            p ? (
              <View
                key={p.userId}
                style={{ flex: 1, alignItems: 'center', gap: 6 }}
              >
                <View
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 24,
                    backgroundColor: c.surface2,
                    borderWidth: isFirst(i) ? 3 : 0,
                    borderColor: c.trophy,
                  }}
                />
                <Text variant="caption" weight="600" numberOfLines={1}>
                  {p.username}
                </Text>
                <View
                  style={{
                    width: '100%',
                    height: heights[i],
                    borderTopLeftRadius: 14,
                    borderTopRightRadius: 14,
                    backgroundColor: isFirst(i) ? c.trophy : c.surface,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    variant="headline"
                    weight="800"
                    color={isFirst(i) ? c.onTrophy : c.text}
                  >
                    {p.rank}
                  </Text>
                  <Text
                    variant="mono"
                    color={isFirst(i) ? c.onTrophy : gainColor(p)}
                  >
                    {formatPercent(p.gainPct)}
                  </Text>
                </View>
              </View>
            ) : null
          )}
        </View>
      ) : null}

      <View>
        {(level ? top : top.slice(3)).map((p) => (
          <View
            key={p.userId}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingVertical: 12,
              borderBottomWidth: 1,
              borderBottomColor: c.line,
            }}
          >
            <Text variant="mono" color={c.text3} style={{ width: 32 }}>
              {p.rank}
            </Text>
            <Text
              variant="label"
              weight={p.isMe ? '700' : '600'}
              style={{ flex: 1 }}
              numberOfLines={1}
            >
              {p.isMe ? `${p.username} (you)` : p.username}
            </Text>
            <Coins value={p.totalValue} variant="caption" decimals={0} />
            <Text
              variant="mono"
              color={gainColor(p)}
              style={{ width: 72, textAlign: 'right' }}
            >
              {formatPercent(p.gainPct)}
            </Text>
          </View>
        ))}
      </View>

      {me ? (
        <View
          style={{
            borderRadius: radius.card - 2,
            backgroundColor: mode === 'light' ? '#0C0E14' : c.surface,
            padding: 16,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <Text variant="mono" color={c.trophy}>
            #{me.rank}
          </Text>
          <View style={{ flex: 1 }}>
            <Text variant="label" weight="700" color="#FFFFFF">
              You
            </Text>
            <Coins
              value={me.totalValue}
              variant="caption"
              color="#B4B9C6"
              coinColor="#FFFFFF"
              decimals={2}
            />
          </View>
          <Text variant="mono" color={me.gainPct >= 0 ? '#7FE38A' : '#FF7A66'}>
            {formatPercent(me.gainPct)}
          </Text>
        </View>
      ) : null}
    </Screen>
  )
}

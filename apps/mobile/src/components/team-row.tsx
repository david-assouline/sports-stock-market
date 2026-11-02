import { coinsLabel, formatPercent, sportEmoji } from '@sporty/brand'
import * as Haptics from 'expo-haptics'
import { Link, router } from 'expo-router'
import { Pressable, View } from 'react-native'

import { Coins } from '@/components/coin'
import { Icon } from '@/components/icon'
import { LineChart } from '@/components/line-chart'
import { LockChip } from '@/components/lock-chip'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import { UnrealizedPnl } from '@/components/unrealized-pnl'
import { trackEvent } from '@/lib/analytics'
import type { MarketTeam } from '@/lib/queries'
import { useTheme } from '@/theme/theme'

/** Team list row: tile, name, sparkline, price, % change. Opens the team page. */
export function TeamRow({
  team,
  subtitle,
  sparkline = false,
  value,
  cost,
  sellOnly = false,
  showLock = false,
}: {
  team: MarketTeam
  subtitle?: string
  sparkline?: boolean
  value?: number
  cost?: number
  /** Priced under the buy minimum: faded with a lock (it can still be sold). */
  sellOnly?: boolean
  /** Show "Locks in 42m" / "Locked" for teams the player cares about. */
  showLock?: boolean
}) {
  const { c } = useTheme()
  // Green is for gains only: a flat day (0.00% once rounded) stays neutral.
  const flat = Math.round(team.changePct * 100) === 0
  const tone = flat ? c.text3 : team.changePct > 0 ? c.gain : c.loss
  // Long press goes straight to the trade sheet (and its submit lock).
  const quickTrade = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
    const side = sellOnly ? 'sell' : 'buy'
    void trackEvent({ name: 'quick_trade_opened', side })
    router.push({ pathname: '/trade', params: { id: team.id, side } })
  }
  return (
    <Link href={{ pathname: '/team/[id]', params: { id: team.id } }} asChild>
      <Pressable
        accessibilityRole="button"
        // Read the row the way it looks: price and move, not just the name.
        accessibilityLabel={`${team.fullName}${sellOnly ? ', sell only' : ''}, ${coinsLabel(team.price)}, ${
          flat
            ? 'unchanged'
            : `${team.changePct > 0 ? 'up' : 'down'} ${formatPercent(Math.abs(team.changePct), { signed: false })}`
        }, open team`}
        accessibilityHint={`Long press to ${sellOnly ? 'sell' : 'buy'}`}
        accessibilityActions={[
          { name: 'longpress', label: sellOnly ? 'Sell' : 'Buy' },
        ]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'longpress') quickTrade()
        }}
        onLongPress={quickTrade}
        delayLongPress={350}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          minHeight: 48,
          opacity: sellOnly ? 0.45 : 1,
        }}
      >
        <TeamTile
          ticker={team.ticker}
          color={team.color}
          league={team.league}
          secondary={team.secondaryColor}
        />
        <View style={{ flex: 1 }}>
          <Text variant="label" numberOfLines={1}>
            {team.teamName}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            {sellOnly ? <Icon name="lock" size={12} color={c.text3} /> : null}
            <Text variant="caption" color={c.text3}>
              {subtitle ?? sportEmoji(team.league)}
            </Text>
            {showLock ? (
              <LockChip locksAt={team.locksAt} isLocked={team.isLocked} />
            ) : null}
          </View>
        </View>
        {sparkline && team.sparkline.length > 1 ? (
          <LineChart
            data={team.sparkline}
            width={56}
            height={24}
            color={tone}
            baselineColor="transparent"
          />
        ) : null}
        <View style={{ alignItems: 'flex-end', minWidth: 76 }}>
          <Coins value={value ?? team.price} variant="label" decimals={2} />
          {cost !== undefined && value !== undefined ? (
            <UnrealizedPnl
              value={value}
              cost={cost}
              compact
              showLabel={false}
            />
          ) : (
            <Text variant="caption" color={tone}>
              {formatPercent(team.changePct)}
            </Text>
          )}
        </View>
      </Pressable>
    </Link>
  )
}

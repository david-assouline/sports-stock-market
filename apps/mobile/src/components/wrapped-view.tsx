import {
  accessibleTeamColor,
  formatCoinsText,
  palette,
  radius,
  sportName,
} from '@sporty/brand'
import { View } from 'react-native'

import { Coins } from '@/components/coin'
import { Button } from '@/components/form'
import { INK, ShareCard, useShareCard } from '@/components/share-card'
import { TeamTile } from '@/components/team-tile'
import { Text } from '@/components/text'
import { seasonLabel } from '@/lib/album'
import { settlementLine, type SeasonWrapped } from '@/lib/wrapped'
import { useTheme } from '@/theme/theme'

/** Season Wrapped: the season's result, the champion, stats and a share card. */
export function WrappedView({ w }: { w: SeasonWrapped }) {
  const { c } = useTheme()
  const card = useShareCard('wrapped')
  const season = `${seasonLabel(w.sport, w.seasonYear)} ${sportName(w.sport).toLowerCase()}`
  const tone = w.netPnl > 0 ? c.gain : w.netPnl < 0 ? c.loss : c.text2
  const won = w.wonShares > 0
  return (
    <>
      <View style={{ gap: 6 }}>
        <Text variant="overline" color={c.text3}>
          {season} season
        </Text>
        <Coins
          value={w.netPnl}
          variant="hero"
          color={tone}
          decimals={2}
          signed
        />
        <Text variant="body" color={c.text2}>
          {settlementLine(w)}
        </Text>
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          padding: 16,
          borderRadius: radius.card,
          backgroundColor: c.surface,
        }}
      >
        <TeamTile
          ticker={w.champion.ticker}
          color={w.champion.color}
          secondary={w.champion.secondary ?? undefined}
          league={w.sport}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="label" weight="700">
            {w.champion.name}, champions
          </Text>
          <Text variant="caption" color={c.text2}>
            {w.championHoldersPct}% of {w.players.toLocaleString('en-US')}{' '}
            players held them at the end
          </Text>
        </View>
      </View>

      <View
        style={{
          borderRadius: radius.card,
          backgroundColor: c.surface,
          padding: 16,
          gap: 14,
        }}
      >
        <Line label="Payout">
          {won ? (
            <Coins value={w.wonAmount} variant="label" decimals={0} />
          ) : (
            <Text variant="label" color={c.text3}>
              —
            </Text>
          )}
        </Line>
        <Line label="Trades">
          <Text variant="label">{w.trades}</Text>
        </Line>
        <Line label="Best sale">
          {w.bestSale ? (
            <>
              <Text variant="label" numberOfLines={1} style={{ flexShrink: 1 }}>
                {w.bestSale.team}
              </Text>
              <Coins
                value={w.bestSale.gain}
                variant="caption"
                color={c.gain}
                decimals={2}
                signed
              />
            </>
          ) : (
            <Text variant="label" color={c.text3}>
              —
            </Text>
          )}
        </Line>
        {w.teamsBacked.length > 0 ? (
          <View style={{ gap: 6 }}>
            <Text variant="body" color={c.text2}>
              Teams you backed
            </Text>
            <Text variant="label">
              {w.teamsBacked.map((t) => t.name).join(', ')}
            </Text>
          </View>
        ) : null}
      </View>

      <Button
        label="Share your season"
        onPress={() => card.share(shareText(w, season))}
        busy={card.sharing}
      />

      {/* A winning season wears the champion's colors. */}
      <ShareCard
        cardRef={card.ref}
        background={won ? accessibleTeamColor(w.champion.color) : INK}
      >
        <Text variant="overline" color={palette.dark.trophy}>
          My {season} season
        </Text>
        <Coins
          value={w.netPnl}
          variant="display"
          color="#FFFFFF"
          coinColor="#FFFFFF"
          decimals={0}
          signed
        />
        <Text variant="title" weight="800" color={palette.dark.text}>
          {won
            ? `Backed the ${w.champion.name}`
            : `${w.trades} trades, ${w.teamsBacked.length} teams`}
        </Text>
        <Text variant="body" color={palette.dark.text2}>
          on Sporty Stocks
        </Text>
      </ShareCard>
    </>
  )
}

function shareText(w: SeasonWrapped, season: string) {
  const pnl = formatCoinsText(w.netPnl, { decimals: 2, signed: true })
  const champ =
    w.wonShares > 0
      ? `, and I had the ${w.champion.name}`
      : `. The ${w.champion.name} won it`
  return `My ${season} season on Sporty Stocks: ${pnl}${champ}. sportystocks.com`
}

function Line({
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

import { formatCoinsText, formatPercent, palette, radius } from '@sporty/brand'
import { View } from 'react-native'

import { Coins } from '@/components/coin'
import { Button } from '@/components/form'
import {
  CardHeadline,
  INK,
  ShareCard,
  useShareCard,
} from '@/components/share-card'
import { Text } from '@/components/text'
import {
  rankMoveLabel,
  weekRangeLabel,
  type RecapTeam,
  type WeeklyRecap,
} from '@/lib/recap'
import { useTheme } from '@/theme/theme'

/** The weekly recap's content and its share card. */
export function RecapView({ r }: { r: WeeklyRecap }) {
  const { c } = useTheme()
  const card = useShareCard('recap')
  const tone = (value: number) =>
    value > 0 ? c.gain : value < 0 ? c.loss : c.text2
  return (
    <>
      <View style={{ gap: 6 }}>
        <Text variant="overline" color={c.text3}>
          {weekRangeLabel(r.weekStart, r.weekEnd)}
        </Text>
        <Text variant="hero" color={tone(r.change)}>
          {r.changePct === null ? '—' : formatPercent(r.changePct)}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Coins
            value={r.change}
            variant="body"
            color={tone(r.change)}
            decimals={2}
            signed
          />
          <Text variant="body" color={c.text2}>
            this week, now
          </Text>
          <Coins value={r.endValue} variant="body" decimals={2} />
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
        <TeamLine label="Best team" team={r.best} />
        <TeamLine label="Worst team" team={r.worst} />
        <Line label="Rank">
          <Text variant="label">{rankMoveLabel(r.rankStart, r.rankEnd)}</Text>
          <Text variant="caption" color={c.text3}>
            of {r.players.toLocaleString('en-US')}
          </Text>
        </Line>
        <Line label="Call it">
          <Text variant="label">
            {r.calls.wins + r.calls.losses === 0
              ? 'No calls'
              : `${r.calls.wins}–${r.calls.losses}`}
          </Text>
        </Line>
      </View>

      <Button
        label="Share your week"
        onPress={() => card.share(shareText(r))}
        busy={card.sharing}
      />

      <ShareCard cardRef={card.ref} background={INK}>
        <Text variant="overline" color={palette.dark.trophy}>
          My week · {weekRangeLabel(r.weekStart, r.weekEnd)}
        </Text>
        <CardHeadline>
          {r.changePct === null ? '—' : formatPercent(r.changePct)}
        </CardHeadline>
        {r.best ? (
          <Text variant="title" weight="800" color={palette.dark.text}>
            Best: {r.best.teamName} {formatPercent(r.best.pct)}
          </Text>
        ) : null}
        <Text variant="body" color={palette.dark.text2}>
          {rankMoveLabel(r.rankStart, r.rankEnd)} on Sporty Stocks
        </Text>
      </ShareCard>
    </>
  )
}

function shareText(r: WeeklyRecap) {
  const pct = r.changePct === null ? '' : ` ${formatPercent(r.changePct)}`
  const best = r.best ? `, led by the ${r.best.teamName}` : ''
  return `My week on Sporty Stocks:${pct} (${formatCoinsText(r.change, { decimals: 2, signed: true })})${best}. sportystocks.com`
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

function TeamLine({ label, team }: { label: string; team: RecapTeam | null }) {
  const { c } = useTheme()
  return (
    <Line label={label}>
      {team ? (
        <>
          <Text variant="label">{team.teamName}</Text>
          <Coins
            value={team.move}
            variant="caption"
            color={team.move > 0 ? c.gain : c.loss}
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
  )
}

import { crestColors, formatCoins } from '@sporty/brand'
import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { parseMatchupSlug } from '@/lib/utils/comparison'
import { formatOdds } from '../../../teams/sports'
import { fetchTeamData } from '../../../teams/[sport]/[abbreviation]/team-data'
import { getCompareSport } from '../../sports'

export const alt = 'Two team stocks compared on Sporty Stocks'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
// Same cadence as the page: prices move a few times a day.
export const revalidate = 900

const INK = '#0C0E14'
const MUTED = 'rgba(255,255,255,0.7)'

// Read once per server instance; none of it depends on the request.
const assets = Promise.all([
  readFile(join(process.cwd(), 'src/app/draft/[id]/Onest-ExtraBold.ttf')),
  readFile(join(process.cwd(), 'src/app/draft/[id]/Onest-Medium.ttf')),
  readFile(join(process.cwd(), 'public/assets/green-logo.svg')),
  readFile(join(process.cwd(), 'public/assets/coin.svg')),
])

const svgSrc = (svg: Buffer) =>
  `data:image/svg+xml;base64,${svg.toString('base64')}`

type TeamData = NonNullable<Awaited<ReturnType<typeof fetchTeamData>>>

function Side({ team, coin }: { team: TeamData; coin: Buffer }) {
  const crest = crestColors(team.color, team.secondaryColor)
  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 18,
      }}
    >
      <div
        style={{
          width: 140,
          height: 140,
          borderRadius: 34,
          background: crest.body,
          color: crest.text,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 48,
          fontWeight: 800,
          letterSpacing: -2,
        }}
      >
        {team.abbreviation.slice(0, 3)}
      </div>
      <div
        style={{
          fontSize: 38,
          fontWeight: 800,
          letterSpacing: -1,
          textAlign: 'center',
          maxWidth: 440,
        }}
      >
        {team.fullName}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <img src={svgSrc(coin)} width={40} height={46} alt="" />
        <div style={{ fontSize: 64, fontWeight: 800, letterSpacing: -2 }}>
          {formatCoins(team.currentPrice, { decimals: 2 })}
        </div>
      </div>
      <div style={{ fontSize: 26, fontWeight: 500, color: MUTED }}>
        {`Championship odds ${formatOdds(team.championshipProbability)}`}
      </div>
    </div>
  )
}

export default async function Image({
  params,
}: {
  params: Promise<{ sport: string; matchup: string }>
}) {
  const { sport, matchup } = await params
  const page = getCompareSport(sport)
  const parsed = parseMatchupSlug(matchup)
  const [[extraBold, medium, logo, coin], first, second] = await Promise.all([
    assets,
    page && parsed ? fetchTeamData(parsed.team1, page.sport) : null,
    page && parsed ? fetchTeamData(parsed.team2, page.sport) : null,
  ])

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: INK,
        color: '#FFFFFF',
        padding: 56,
        fontFamily: 'Onest',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <img src={svgSrc(logo)} width={52} height={52} alt="" />
        <div style={{ fontSize: 30, fontWeight: 800 }}>Sporty Stocks</div>
        {page ? (
          <div
            style={{
              marginLeft: 'auto',
              fontSize: 26,
              fontWeight: 500,
              color: MUTED,
            }}
          >
            {page.label}
          </div>
        ) : null}
      </div>
      {first && second ? (
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <Side team={first} coin={coin} />
          <div style={{ fontSize: 36, fontWeight: 800, color: MUTED }}>vs</div>
          <Side team={second} coin={coin} />
        </div>
      ) : (
        <div style={{ fontSize: 96, fontWeight: 800, letterSpacing: -3 }}>
          Trade your teams.
        </div>
      )}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          fontSize: 30,
        }}
      >
        <div style={{ fontWeight: 800 }}>Which team are you backing?</div>
        <div style={{ marginLeft: 'auto', color: MUTED, fontWeight: 500 }}>
          sportystocks.com
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: 'Onest', data: extraBold, weight: 800, style: 'normal' },
        { name: 'Onest', data: medium, weight: 500, style: 'normal' },
      ],
    }
  )
}

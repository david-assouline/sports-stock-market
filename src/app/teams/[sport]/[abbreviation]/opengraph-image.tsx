import { crestColors, formatCoins } from '@sporty/brand'
import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { formatOdds, getSportPage } from '../../sports'
import { fetchTeamData } from './team-data'

export const alt = 'A team stock on Sporty Stocks'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
// Same cadence as the page: prices move a few times a day.
export const revalidate = 900

const INK = '#0C0E14'
const GAIN = '#7FE38A'
const LOSS = '#FF7A66'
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

export default async function Image({
  params,
}: {
  params: Promise<{ sport: string; abbreviation: string }>
}) {
  const { sport, abbreviation } = await params
  const page = getSportPage(sport)
  const [[extraBold, medium, logo, coin], team] = await Promise.all([
    assets,
    page ? fetchTeamData(abbreviation.toUpperCase(), page.sport) : null,
  ])

  // Green is for gains only; a move that rounds to flat stays white.
  const move = Math.round((team?.priceChangePercent ?? 0) * 100)
  const tone = move > 0 ? GAIN : move < 0 ? LOSS : '#FFFFFF'
  const change =
    move === 0
      ? '0.00% today'
      : // The bundled Onest has no arrow glyphs, so the sign carries it.
        `${move > 0 ? '+' : '−'}${Math.abs(move / 100).toFixed(2)}% today`
  const crest = team ? crestColors(team.color, team.secondaryColor) : null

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
        padding: 64,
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
      {team && crest ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 40 }}>
          <div
            style={{
              width: 168,
              height: 168,
              borderRadius: 40,
              background: crest.body,
              color: crest.text,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 56,
              fontWeight: 800,
              letterSpacing: -2,
            }}
          >
            {team.abbreviation.slice(0, 3)}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ fontSize: 56, fontWeight: 800, letterSpacing: -2 }}>
              {team.fullName}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <img src={svgSrc(coin)} width={64} height={74} alt="" />
              <div
                style={{
                  fontSize: 112,
                  fontWeight: 800,
                  letterSpacing: -4,
                  lineHeight: 1,
                }}
              >
                {formatCoins(team.currentPrice, { decimals: 2 })}
              </div>
            </div>
          </div>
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
          gap: 32,
          fontSize: 34,
          fontWeight: 800,
        }}
      >
        {team ? <div style={{ color: tone }}>{change}</div> : null}
        {team ? (
          <div style={{ color: MUTED, fontWeight: 500 }}>
            {`Championship odds ${formatOdds(team.championshipProbability)}`}
          </div>
        ) : null}
        <div
          style={{
            marginLeft: 'auto',
            color: MUTED,
            fontWeight: 500,
          }}
        >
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

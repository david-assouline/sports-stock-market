import { crestColors } from '@sporty/brand'
import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import {
  dayLabel,
  fetchFinishedDraft,
  percentileLine,
  signedPct,
} from '../draft-data'

export const alt = 'A Daily Draft result on Sporty Stocks'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const revalidate = 300

const INK = '#0C0E14'
const GAIN = '#7FE38A'
const LOSS = '#FF7A66'

// Read once per server instance; none of it depends on the request.
const assets = Promise.all([
  readFile(join(process.cwd(), 'src/app/draft/[id]/Onest-ExtraBold.ttf')),
  readFile(join(process.cwd(), 'src/app/draft/[id]/Onest-Medium.ttf')),
  readFile(join(process.cwd(), 'public/assets/green-logo.svg')),
])

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [[extraBold, medium, logo], draft] = await Promise.all([
    assets,
    fetchFinishedDraft(id),
  ])
  const logoSrc = `data:image/svg+xml;base64,${logo.toString('base64')}`
  // Green is for gains only; a flat result stays white.
  const move = Math.round((draft?.returnPct ?? 0) * 10)
  const tone = move > 0 ? GAIN : move < 0 ? LOSS : '#FFFFFF'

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
        <img src={logoSrc} width={52} height={52} alt="" />
        <div style={{ fontSize: 30, fontWeight: 800 }}>Sporty Stocks</div>
        <div
          style={{
            marginLeft: 'auto',
            fontSize: 26,
            fontWeight: 500,
            color: 'rgba(255,255,255,0.75)',
          }}
        >
          {draft
            ? `Daily Draft · ${dayLabel(draft.day)} · ${draft.status === 'final' ? 'Final' : 'Live'}`
            : 'Daily Draft'}
        </div>
      </div>
      {draft ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div
            style={{
              fontSize: 168,
              fontWeight: 800,
              letterSpacing: -6,
              lineHeight: 1,
              color: tone,
            }}
          >
            {signedPct(draft.returnPct)}
          </div>
          <div style={{ fontSize: 40, fontWeight: 800 }}>
            {percentileLine(draft)}
          </div>
        </div>
      ) : (
        <div style={{ fontSize: 96, fontWeight: 800, letterSpacing: -3 }}>
          Five spins. Five teams.
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        {(draft?.picks ?? []).map((pick, i) => {
          const { body, text } = crestColors(pick.color, pick.secondary)
          return (
            <div
              key={`${pick.teamId}-${i}`}
              style={{
                width: 96,
                height: 96,
                borderRadius: 24,
                background: body,
                color: text,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 34,
                fontWeight: 800,
                letterSpacing: -1,
              }}
            >
              {pick.ticker.slice(0, 3)}
            </div>
          )
        })}
        <div
          style={{
            marginLeft: 'auto',
            fontSize: 28,
            fontWeight: 500,
            color: 'rgba(255,255,255,0.75)',
          }}
        >
          sportystocks.com/draft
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

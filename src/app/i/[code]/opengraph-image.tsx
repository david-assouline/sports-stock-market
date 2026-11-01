import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { INVITE_GIFT_SHARES } from '@/lib/referrals'

import { findGroup, findInviter } from './invite-data'

export const alt = 'An invite to Sporty Stocks'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
// Usernames rarely change; a day keeps the lookup off every chat preview.
export const revalidate = 86400

const INK = '#0C0E14'
const MUTED = 'rgba(255,255,255,0.7)'

// Read once per server instance; none of it depends on the request.
const assets = Promise.all([
  readFile(join(process.cwd(), 'src/app/draft/[id]/Onest-ExtraBold.ttf')),
  readFile(join(process.cwd(), 'src/app/draft/[id]/Onest-Medium.ttf')),
  readFile(join(process.cwd(), 'public/assets/green-logo.svg')),
])

const svgSrc = (svg: Buffer) =>
  `data:image/svg+xml;base64,${svg.toString('base64')}`

export default async function Image({
  params,
}: {
  params: Promise<{ code: string }>
}) {
  const { code } = await params
  const [[extraBold, medium, logo], invite, group] = await Promise.all([
    assets,
    findInviter(code),
    findGroup(code),
  ])
  const headline = group
    ? `Join ${group.name} on Sporty Stocks`
    : invite
      ? `${invite.username} invited you to Sporty Stocks`
      : 'You’re invited to Sporty Stocks'
  const subline = group
    ? 'A private group, ranked by how everyone’s team stocks do.'
    : invite
      ? `You each get ${INVITE_GIFT_SHARES} shares of a random team after your first trade.`
      : 'Buy and sell your teams as their championship odds move.'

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
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div
          style={{
            fontSize: 84,
            fontWeight: 800,
            letterSpacing: -3,
            lineHeight: 1.05,
            maxWidth: 1000,
          }}
        >
          {headline}
        </div>
        <div style={{ fontSize: 36, fontWeight: 500, color: MUTED }}>
          {subline}
        </div>
      </div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          fontSize: 30,
          fontWeight: 500,
          color: MUTED,
        }}
      >
        sportystocks.com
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

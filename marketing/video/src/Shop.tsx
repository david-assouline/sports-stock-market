import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion'

import { INK, SURFACE } from './brand'
import { Coin } from './Coin'
import { font } from './fonts'

// Promotional prize shop (brand book board "Shop"): balance card, filter
// chips, prize cards with a progress bar toward each price. Prizes here are
// aspirational for the ads; the app's Shop is not this catalogue today.
// Team gear is drawn in team colors with no real logos or league marks.

const RED = '#AF1E2D'
const NAVY = '#192168'
const GAIN = '#1A7F36'
const BALANCE = 2021

function Jersey() {
  return (
    <svg width="150" height="140" viewBox="0 0 150 140">
      <path
        d="M45 10 L60 4 Q75 16 90 4 L105 10 L140 32 L126 62 L110 54 L110 134 L40 134 L40 54 L24 62 L10 32 Z"
        fill={RED}
      />
      <path d="M40 92 H110 V104 H40 Z" fill="#FFFFFF" />
      <path d="M40 104 H110 V112 H40 Z" fill={NAVY} />
      <path
        d="M60 4 Q75 16 90 4"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="5"
      />
      <text
        x="75"
        y="80"
        textAnchor="middle"
        fontFamily="Onest"
        fontWeight="700"
        fontSize="34"
        fill="#FFFFFF"
      >
        27
      </text>
    </svg>
  )
}

function Tickets() {
  const stub = (dx: number, dy: number, r: number, c: string) => (
    <g transform={`translate(${dx} ${dy}) rotate(${r} 70 35)`}>
      <path
        d="M0 0 H140 V24 a10 10 0 0 0 0 22 V70 H0 V46 a10 10 0 0 0 0 -22 Z"
        fill={c}
      />
      <path
        d="M100 6 V64"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeDasharray="4 4"
      />
      <text
        x="18"
        y="32"
        fontFamily="Onest"
        fontWeight="700"
        fontSize="15"
        fill="#FFFFFF"
      >
        GAME DAY
      </text>
      <text x="18" y="54" fontFamily="Onest" fontSize="13" fill="#FFFFFF">
        SEC 112 · ROW F
      </text>
      <text
        x="112"
        y="42"
        fontFamily="Onest"
        fontWeight="700"
        fontSize="14"
        fill="#FFFFFF"
      >
        ADMIT
      </text>
    </g>
  )
  return (
    <svg width="170" height="130" viewBox="0 0 170 130">
      {stub(18, 10, -8, NAVY)}
      {stub(10, 48, 4, RED)}
    </svg>
  )
}

function SignedPuck() {
  return (
    <svg width="150" height="120" viewBox="0 0 150 120">
      <ellipse cx="75" cy="78" rx="62" ry="22" fill="#2A2D35" />
      <rect x="13" y="50" width="124" height="28" fill="#2A2D35" />
      <ellipse cx="75" cy="50" rx="62" ry="22" fill="#3B404C" />
      <path
        d="M40 52 C55 38 70 62 85 44 S110 52 112 46"
        fill="none"
        stroke="#FFD23F"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  )
}

function Cap() {
  return (
    <svg width="150" height="110" viewBox="0 0 150 110">
      <path d="M22 72 Q22 18 75 16 Q128 18 128 72 Z" fill={INK} />
      <path d="M100 72 Q140 70 146 84 Q120 92 96 84 Z" fill="#26292F" />
      <path d="M22 72 H128" stroke="#3B404C" strokeWidth="4" />
      <g transform="translate(57 32) scale(0.035)" fill="#58CF5C">
        <path d="M500 0 L1000 290 V710 L500 1000 L0 710 V290 Z" />
      </g>
    </svg>
  )
}

function SignedBall() {
  return (
    <svg width="130" height="130" viewBox="0 0 130 130">
      <circle
        cx="65"
        cy="65"
        r="52"
        fill="#F7F3EA"
        stroke="#D9D2C3"
        strokeWidth="3"
      />
      <path
        d="M30 28 Q52 65 30 102"
        fill="none"
        stroke="#C2410C"
        strokeWidth="3"
        strokeDasharray="5 5"
      />
      <path
        d="M100 28 Q78 65 100 102"
        fill="none"
        stroke="#C2410C"
        strokeWidth="3"
        strokeDasharray="5 5"
      />
      <path
        d="M42 70 C52 58 62 78 72 62 S90 70 92 64"
        fill="none"
        stroke={NAVY}
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  )
}

function Frame() {
  return (
    <div
      style={{
        width: 96,
        height: 96,
        borderRadius: '50%',
        border: '8px solid #FFD23F',
        background: '#E2E4EA',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 40,
      }}
    >
      🏒
    </div>
  )
}

type Item = { name: string; price: number; art: () => React.ReactNode }

const ITEMS: Item[] = [
  { name: 'Profile frame', price: 1500, art: Frame },
  { name: 'Team jersey', price: 25000, art: Jersey },
  { name: '2 game tickets', price: 40000, art: Tickets },
  { name: 'Signed puck', price: 15000, art: SignedPuck },
  { name: 'Sporty Stocks cap', price: 8000, art: Cap },
  { name: 'Signed ball', price: 30000, art: SignedBall },
]

export function Shop() {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const scroll = interpolate(frame, [40, 130], [0, -520], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })
  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 140 } })
  return (
    <AbsoluteFill style={{ background: SURFACE, alignItems: 'center' }}>
      <div
        style={{
          marginTop: 150,
          width: 860,
          height: 1180,
          borderRadius: 64,
          overflow: 'hidden',
          background: '#FFFFFF',
          boxShadow: '0 30px 80px rgba(12,14,20,0.25)',
          transform: `translateY(${(1 - enter) * 80}px)`,
          opacity: enter,
        }}
      >
        <div
          style={{ padding: '70px 46px', transform: `translateY(${scroll}px)` }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
            }}
          >
            <div
              style={{
                ...font,
                fontSize: 68,
                fontWeight: 700,
                letterSpacing: -2,
              }}
            >
              Shop
            </div>
            <div
              style={{
                ...font,
                fontSize: 28,
                fontWeight: 600,
                textDecoration: 'underline',
              }}
            >
              My rewards
            </div>
          </div>
          <div
            style={{
              marginTop: 26,
              background: INK,
              borderRadius: 30,
              padding: '30px 34px',
              color: '#fff',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <div style={{ ...font, fontSize: 26, color: '#B4B9C6' }}>
                Available to spend
              </div>
              <div
                style={{
                  ...font,
                  fontSize: 64,
                  fontWeight: 700,
                  letterSpacing: -1,
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <Coin white size={64} />
                {BALANCE.toLocaleString('en-US')}
              </div>
            </div>
            <div
              style={{
                ...font,
                fontSize: 23,
                color: '#B4B9C6',
                textAlign: 'right',
                maxWidth: 260,
                lineHeight: 1.35,
              }}
            >
              Earn more from championship payouts and challenges
            </div>
          </div>
          <div style={{ display: 'flex', gap: 12, marginTop: 26 }}>
            {['All', 'Digital', 'Merch', 'Experiences'].map((f, i) => (
              <div
                key={f}
                style={{
                  ...font,
                  fontSize: 27,
                  fontWeight: 600,
                  padding: '14px 28px',
                  borderRadius: 999,
                  background: i === 0 ? INK : SURFACE,
                  color: i === 0 ? '#fff' : INK,
                }}
              >
                {f}
              </div>
            ))}
          </div>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 22,
              marginTop: 28,
            }}
          >
            {ITEMS.map((it, i) => {
              const p = spring({
                frame: frame - 6 - i * 4,
                fps,
                config: { damping: 14, stiffness: 160 },
              })
              const canRedeem = BALANCE >= it.price
              // Progress bars fill as the card lands.
              const fill =
                Math.min(1, BALANCE / it.price) *
                interpolate(frame - 10 - i * 4, [0, 20], [0, 1], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                })
              return (
                <div
                  key={it.name}
                  style={{
                    width: 373,
                    background: SURFACE,
                    borderRadius: 30,
                    padding: 22,
                    transform: `scale(${0.85 + 0.15 * p})`,
                    opacity: p,
                  }}
                >
                  <div
                    style={{
                      height: 190,
                      borderRadius: 22,
                      background: '#E2E4EA',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                    }}
                  >
                    {it.art()}
                  </div>
                  <div
                    style={{
                      ...font,
                      fontSize: 30,
                      fontWeight: 700,
                      marginTop: 18,
                    }}
                  >
                    {it.name}
                  </div>
                  <div
                    style={{
                      ...font,
                      fontSize: 30,
                      fontWeight: 700,
                      marginTop: 6,
                      display: 'flex',
                      alignItems: 'center',
                      color: INK,
                    }}
                  >
                    <Coin size={30} />
                    {it.price.toLocaleString('en-US')}
                  </div>
                  {canRedeem ? (
                    <div
                      style={{
                        ...font,
                        marginTop: 12,
                        display: 'inline-block',
                        fontSize: 22,
                        color: GAIN,
                        background: '#E3F4E6',
                        borderRadius: 8,
                        padding: '6px 12px',
                      }}
                    >
                      You can redeem
                    </div>
                  ) : (
                    <div
                      style={{
                        marginTop: 16,
                        height: 10,
                        borderRadius: 999,
                        background: '#E2E4EA',
                      }}
                    >
                      <div
                        style={{
                          width: `${Math.max(3, fill * 100)}%`,
                          height: 10,
                          borderRadius: 999,
                          background: INK,
                        }}
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  )
}

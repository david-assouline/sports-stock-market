import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion'

import { INK, SURFACE, TEXT3, teamTint } from './brand'
import { Captions } from './Captions'
import { Coin } from './Coin'
import { Crest } from './Crest'
import { font } from './fonts'
import { Phone } from './Phone'
import { Shop } from './Shop'
import { layout, type Slot, type Timing } from './timeline'

export interface Team {
  ticker: string
  name: string
  color: string
  secondary: string
  price: string
  sport: string
}
// A type alias (not an interface) so Remotion accepts it as composition props.
export type AdProps = {
  id: string
  team: Team
  timing: Timing
}

export function Ad({ id, team, timing }: AdProps) {
  const { slots } = layout(timing)
  return (
    <AbsoluteFill style={{ background: '#FFFFFF' }}>
      {slots.map((s, i) => {
        // The first scene is on screen from frame 0 (a hook can't open on
        // a blank frame); its voice still starts after the short lead-in.
        const lead = i === 0 ? s.from : 0
        return (
          <Sequence
            key={i}
            from={s.from - lead}
            durationInFrames={s.frames + lead}
          >
            <Scene slot={{ ...s, frames: s.frames + lead }} team={team} />
            <Sequence from={lead}>
              <Audio src={staticFile(`voice/${id}/${s.file}`)} />
            </Sequence>
          </Sequence>
        )
      })}
      <Captions lines={slots.map((s) => s.words)} />
    </AbsoluteFill>
  )
}

function useIn(delay = 0) {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  return spring({
    frame: frame - delay,
    fps,
    config: { damping: 16, stiffness: 140 },
  })
}

function Scene({ slot, team }: { slot: Slot; team: Team }) {
  switch (slot.scene) {
    case 'hook':
      return <Hook team={team} />
    case 'hook-market':
      return <HookMarket frames={slot.frames} />
    case 'hook-buy':
      return <HookBuy frames={slot.frames} team={team} />
    case 'market':
      return (
        <Centered top={150}>
          <Phone
            src="market.png"
            from={{ scale: 1, y: 0.3 }}
            to={{ scale: 1, y: 0.75 }}
            durationInFrames={slot.frames}
          />
        </Centered>
      )
    case 'price':
      return (
        <Centered top={150}>
          <Phone
            src={`${team.ticker}-team.png`}
            from={{ scale: 1, y: 0.2 }}
            to={{ scale: 1.12, y: 0.16 }}
            durationInFrames={slot.frames}
          />
        </Centered>
      )
    case 'chart':
      return (
        <Centered top={150}>
          <Phone
            src={`${team.ticker}-team.png`}
            from={{ scale: 1.12, y: 0.16 }}
            to={{ scale: 1.12, y: 0.36 }}
            durationInFrames={slot.frames}
          />
        </Centered>
      )
    case 'payout':
      return <Payout team={team} />
    case 'shop':
      return <Shop />
    case 'buy':
      return <Buy frames={slot.frames} team={team} />
    case 'end':
      return <End />
    default:
      return null
  }
}

function Centered({
  top,
  children,
}: {
  top: number
  children: React.ReactNode
}) {
  const p = useIn()
  return (
    <AbsoluteFill style={{ background: SURFACE, alignItems: 'center' }}>
      <div style={{ marginTop: top + (1 - p) * 80, opacity: p }}>
        {children}
      </div>
    </AbsoluteFill>
  )
}

function Hook({ team }: { team: Team }) {
  const p = useIn(2)
  const tint = teamTint(team.color, team.secondary)
  return (
    <AbsoluteFill style={{ background: tint, alignItems: 'center' }}>
      <div
        style={{
          marginTop: 330,
          transform: `scale(${0.6 + 0.4 * p}) rotate(${(1 - p) * -12}deg)`,
          opacity: p,
        }}
      >
        <Crest
          ticker={team.ticker}
          color={team.color}
          secondary={team.secondary}
          size={460}
          onTeamColor
        />
      </div>
      <div
        style={{
          ...font,
          color: '#FFFFFF',
          fontSize: 58,
          fontWeight: 600,
          marginTop: 30,
          opacity: p,
        }}
      >
        {team.name}
      </div>
    </AbsoluteFill>
  )
}

// Hooks: the real app is on screen from frame 0 (no fade-in), so the
// first second already says "this is an app".

function HookMarket({ frames }: { frames: number }) {
  return (
    <AbsoluteFill style={{ background: SURFACE, alignItems: 'center' }}>
      <div style={{ marginTop: 150 }}>
        <Phone
          src="market.png"
          from={{ scale: 1.04, y: 0.2 }}
          to={{ scale: 1, y: 0.8 }}
          durationInFrames={frames}
        />
      </div>
    </AbsoluteFill>
  )
}

function HookBuy({ frames, team }: { frames: number; team: Team }) {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  // Finger tap on the Buy button about half a second in.
  const tapAt = Math.round(fps * 0.45)
  const tap = spring({
    frame: frame - tapAt,
    fps,
    config: { damping: 20, stiffness: 180 },
  })
  const down = frame >= tapAt && frame < tapAt + 6
  const done = spring({
    frame: frame - tapAt - 8,
    fps,
    config: { damping: 14, stiffness: 160 },
  })
  return (
    <AbsoluteFill style={{ background: SURFACE, alignItems: 'center' }}>
      <div
        style={{
          marginTop: 150,
          position: 'relative',
          transform: `scale(${down ? 0.985 : 1})`,
        }}
      >
        <Phone
          src={`${team.ticker}-trade.png`}
          height={1260}
          from={{ scale: 1, y: 0.604 }}
          to={{ scale: 1, y: 0.604 }}
          durationInFrames={frames}
        />
        {frame >= tapAt ? (
          <div
            style={{
              position: 'absolute',
              left: 430 - 70 * (1 + tap),
              top: 1192 - 70 * (1 + tap),
              width: 140 * (1 + tap),
              height: 140 * (1 + tap),
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.55)',
              opacity: 1 - tap,
            }}
          />
        ) : null}
        <div
          style={{
            ...font,
            position: 'absolute',
            left: '50%',
            top: 860,
            transform: `translateX(-50%) scale(${0.6 + 0.4 * done})`,
            opacity: done,
            background: INK,
            color: '#FFFFFF',
            fontSize: 52,
            fontWeight: 700,
            padding: '24px 44px',
            borderRadius: 999,
            whiteSpace: 'nowrap',
            boxShadow: '0 20px 50px rgba(12,14,20,0.35)',
          }}
        >
          ✓ Bought {team.name}
        </div>
      </div>
    </AbsoluteFill>
  )
}

function Payout({ team }: { team: Team }) {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const a = useIn(0)
  const b = useIn(14)
  const count = Math.round(
    interpolate(frame, [18, 48], [0, 100], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    })
  )
  // Celebrate loudly: team-color stage, confetti and a pop when the payout lands.
  const tint = teamTint(team.color, team.secondary)
  const pop = spring({
    frame: frame - 44,
    fps,
    config: { damping: 12, stiffness: 120 },
  })
  const big = {
    ...font,
    color: '#FFFFFF',
    fontWeight: 700,
    letterSpacing: -4,
  } as const
  return (
    <AbsoluteFill
      style={{
        alignItems: 'center',
        background: `radial-gradient(120% 80% at 50% 38%, ${tint} 0%, color-mix(in srgb, ${tint} 45%, #0C0E14) 115%)`,
      }}
    >
      <Confetti
        start={44}
        colors={[
          '#FFD23F',
          '#FFFFFF',
          '#FFD23F',
          team.secondary === '#FFFFFF' ? '#B4B9C6' : team.secondary,
        ]}
      />
      <Sequence from={44}>
        <Audio src={staticFile('sfx/yay.mp3')} volume={0.9} />
      </Sequence>
      <div
        style={{
          marginTop: 280,
          display: 'flex',
          alignItems: 'center',
          gap: 28,
          opacity: a,
        }}
      >
        <Crest
          ticker={team.ticker}
          color={team.color}
          secondary={team.secondary}
          size={120}
          onTeamColor
        />
        <div
          style={{
            ...font,
            color: 'rgba(255,255,255,0.85)',
            fontSize: 54,
            fontWeight: 600,
          }}
        >
          1 share
        </div>
      </div>
      <div
        style={{
          ...big,
          fontSize: 70,
          marginTop: 40,
          opacity: a,
          color: 'rgba(255,255,255,0.8)',
        }}
      >
        <Coin white size={70} />
        {team.price}
      </div>
      <div
        style={{
          ...font,
          color: '#FFD23F',
          fontSize: 46,
          fontWeight: 700,
          marginTop: 60,
          opacity: b,
        }}
      >
        🏆 if they win {team.sport === 'NHL' ? 'the Cup' : 'the championship'}
      </div>
      <div
        style={{
          ...big,
          fontSize: 230,
          marginTop: 10,
          opacity: b,
          transform: `scale(${0.8 + 0.2 * b + 0.06 * pop})`,
          textShadow: '0 12px 40px rgba(12,14,20,0.35)',
        }}
      >
        <Coin white size={230} />
        {count}
      </div>
    </AbsoluteFill>
  )
}

function Buy({ frames, team }: { frames: number; team: Team }) {
  const p = useIn()
  return (
    <AbsoluteFill style={{ background: SURFACE, alignItems: 'center' }}>
      <div style={{ marginTop: 150 + (1 - p) * 600 }}>
        <Phone
          src={`${team.ticker}-trade.png`}
          from={{ scale: 1, y: 0.42 }}
          to={{ scale: 1.06, y: 0.42 }}
          durationInFrames={frames}
        />
      </div>
    </AbsoluteFill>
  )
}

function End() {
  const p = useIn(2)
  const q = useIn(10)
  return (
    <AbsoluteFill style={{ background: '#FFFFFF', alignItems: 'center' }}>
      <Img
        src={staticFile('brand/green-logo.svg')}
        style={{
          width: 300,
          height: 300,
          marginTop: 380,
          transform: `scale(${0.7 + 0.3 * p})`,
          opacity: p,
        }}
      />
      <div
        style={{
          ...font,
          color: INK,
          fontSize: 96,
          fontWeight: 700,
          letterSpacing: -4,
          marginTop: 30,
          opacity: p,
        }}
      >
        Sporty Stocks
      </div>
      <div
        style={{
          ...font,
          color: TEXT3,
          fontSize: 46,
          marginTop: 8,
          opacity: q,
        }}
      >
        Your teams. Your portfolio.
      </div>
      <div
        style={{
          marginTop: 64,
          display: 'flex',
          gap: 24,
          alignItems: 'center',
          opacity: q,
          transform: `translateY(${(1 - q) * 30}px)`,
        }}
      >
        {/* Official store badges (public/assets/stores), same height. */}
        <Img
          src={staticFile('brand/app-store.svg')}
          style={{ height: 108, width: 'auto' }}
        />
        <Img
          src={staticFile('brand/google-play.svg')}
          style={{ height: 108, width: 'auto' }}
        />
      </div>
    </AbsoluteFill>
  )
}

/** Falling confetti from frame `start`, deterministic per piece. */
function Confetti({ start, colors }: { start: number; colors: string[] }) {
  const frame = useCurrentFrame()
  const t = frame - start
  if (t < 0) return null
  // Stable pseudo-random per piece (no clustering from modulo patterns).
  const rand = (n: number) => {
    const x = Math.sin(n * 12.9898) * 43758.5453
    return x - Math.floor(x)
  }
  return (
    <AbsoluteFill style={{ overflow: 'hidden', pointerEvents: 'none' }}>
      {Array.from({ length: 240 }).map((_, i) => {
        const x = rand(i + 1) * 1140 - 30
        // Some pieces start on screen so the moment lands as a burst.
        const y0 = rand(i + 501) * 1900 - 1500
        const speed = 16 + rand(i + 901) * 14
        const y = y0 + t * speed
        const sway = Math.sin((t + i * 13) / 8) * (20 + rand(i + 77) * 30)
        const rot = (t * (5 + rand(i + 33) * 9) + i * 40) % 360
        const round = rand(i + 7) < 0.25
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x + sway,
              top: y,
              width: round ? 16 : 26,
              height: round ? 16 : 12,
              borderRadius: round ? 8 : 3,
              background: colors[i % colors.length],
              transform: `rotate(${rot}deg)`,
            }}
          />
        )
      })}
    </AbsoluteFill>
  )
}

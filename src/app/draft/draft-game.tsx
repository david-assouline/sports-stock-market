'use client'

import { sportEmoji, sportName } from '@sporty/brand'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { Coins } from '@/components/coin'
import { TeamAvatar } from '@/components/team-avatar'

import { trackDraft } from './analytics'
import {
  BAND_LABEL,
  DRAFT_SPINS,
  draftClient,
  type DraftState,
  type DraftTeam,
} from './draft-data'
import {
  draftToday,
  getWebToken,
  rememberMine,
  todaysMine,
} from './web-storage'

const FRAMES = 9
const FRAME_MS = 70

type Phase =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'drafting'; state: DraftState }

function errorText(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message: unknown }).message
    if (typeof message === 'string' && message) return message
  }
  return 'Something went wrong. Try again.'
}

export function DraftGame() {
  const router = useRouter()
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [doneId, setDoneId] = useState<string | null>(null)

  // Already played today on this browser: point at the result.
  useEffect(() => {
    const id = todaysMine(draftToday())
    if (!id) return
    const timer = setTimeout(() => setDoneId(id), 0)
    return () => clearTimeout(timer)
  }, [])

  const finish = (state: DraftState) => {
    rememberMine(state.id, state.day)
    router.push(`/draft/${state.id}`)
  }

  const start = async () => {
    setPhase({ kind: 'loading' })
    setError(null)
    try {
      const { data, error } = await draftClient().rpc('start_draft', {
        p_token: getWebToken(),
      })
      if (error) throw error
      const state = data as DraftState
      if (state.submitted) finish(state)
      else setPhase({ kind: 'drafting', state })
    } catch (e) {
      setError(errorText(e))
      setPhase({ kind: 'idle' })
    }
  }

  const pick = async (state: DraftState, index: number, team: DraftTeam) => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const { data, error } = await draftClient().rpc('pick_draft', {
        p_id: state.id,
        p_token: getWebToken(),
        p_spin: index + 1,
        p_team: team.teamId,
      })
      if (error) throw error
      const next = data as DraftState
      if (index === 0) trackDraft({ name: 'draft_started' })
      if (next.submitted) {
        const longshots = next.spins.filter(
          (s, i) =>
            s.teams.find((t) => t.teamId === next.picks[i])?.band === 'longshot'
        ).length
        trackDraft({ name: 'draft_submitted', longshots })
        finish(next)
        return
      }
      setPhase({ kind: 'drafting', state: next })
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  if (phase.kind === 'drafting') {
    const index = phase.state.picks.length
    return (
      <Spin
        key={index}
        state={phase.state}
        index={index}
        busy={busy}
        error={error}
        onPick={(team) => void pick(phase.state, index, team)}
      />
    )
  }

  return (
    <div className="flex flex-col items-start gap-4">
      {doneId ? (
        <>
          <p className="text-lg font-semibold">Your picks are in for today.</p>
          <Link
            href={`/draft/${doneId}`}
            className="inline-flex h-12 items-center rounded-lg bg-primary px-6 font-semibold text-primary-foreground hover:opacity-90"
          >
            See how they’re doing
          </Link>
        </>
      ) : (
        <button
          type="button"
          onClick={() => void start()}
          disabled={phase.kind === 'loading'}
          className="inline-flex h-12 items-center rounded-lg bg-primary px-6 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
        >
          {phase.kind === 'loading'
            ? 'Drawing your spins…'
            : 'Start today’s draft'}
        </button>
      )}
      {error ? (
        <p role="alert" className="text-sm text-loss">
          {error}
        </p>
      ) : null}
    </div>
  )
}

function Spin({
  state,
  index,
  busy,
  error,
  onPick,
}: {
  state: DraftState
  index: number
  busy: boolean
  error: string | null
  onPick: (team: DraftTeam) => void
}) {
  const spin = state.spins[index]
  const [frame, setFrame] = useState(0)
  const [faces, setFaces] = useState<DraftTeam[] | null>(null)

  // A short crest shuffle, skipped for reduced motion.
  useEffect(() => {
    if (!spin) return
    const reduce = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches
    const all = state.spins.flatMap((s) => s.teams)
    let n = reduce ? FRAMES : 0
    let timer: ReturnType<typeof setTimeout>
    const tick = () => {
      n += 1
      setFrame(n)
      setFaces(
        n >= FRAMES
          ? null
          : spin.teams.map(
              (t) => all[Math.floor(Math.random() * all.length)] ?? t
            )
      )
      if (n < FRAMES) timer = setTimeout(tick, FRAME_MS)
    }
    timer = setTimeout(tick, 0)
    return () => clearTimeout(timer)
  }, [spin, state.spins])

  if (!spin) return null
  const shuffling = frame < FRAMES
  const picked = state.picks
    .map((id, i) => state.spins[i]?.teams.find((t) => t.teamId === id))
    .filter((t): t is DraftTeam => !!t)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex gap-1.5" aria-hidden="true">
          {Array.from({ length: DRAFT_SPINS }, (_, i) => (
            <span
              key={i}
              className={`h-1 flex-1 rounded-full ${i <= index ? 'bg-foreground' : 'bg-surface'}`}
            />
          ))}
        </div>
        <p className="font-mono text-xs uppercase tracking-[0.12em] text-text-3">
          Spin {index + 1} of {DRAFT_SPINS}
        </p>
        <h2 className="text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
          {sportEmoji(spin.sport)} Pick one{' '}
          {sportName(spin.sport).toLowerCase()} team
        </h2>
        <p className="text-text-2">
          Scored on how its price moves over the next 24 hours.
        </p>
      </div>
      <div className="grid grid-cols-3 gap-3" aria-live="polite">
        {spin.teams.map((team, i) => {
          const face = (shuffling && faces?.[i]) || team
          return (
            <button
              key={team.teamId}
              type="button"
              disabled={busy || shuffling}
              onClick={() => onPick(team)}
              aria-label={`Pick ${team.fullName}, ${team.band ? BAND_LABEL[team.band] : ''}`}
              className="flex min-w-0 flex-col items-center gap-2 rounded-xl bg-surface px-2 py-5 transition hover:ring-2 hover:ring-foreground/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-70"
            >
              <span
                className={`flex h-16 w-16 items-center justify-center [&>svg]:h-16 [&>svg]:w-16 ${shuffling ? '' : 'animate-in zoom-in-90 duration-200'}`}
              >
                <TeamAvatar
                  ticker={face.ticker}
                  color={face.color}
                  secondary={face.secondary}
                  size="lg"
                  alt={shuffling ? 'Shuffling' : `${team.fullName} crest`}
                />
              </span>
              <span
                className={`w-full truncate text-center font-bold ${shuffling ? 'invisible' : ''}`}
              >
                {team.name}
              </span>
              <span
                className={`font-mono text-[11px] uppercase tracking-[0.12em] text-text-3 ${shuffling ? 'invisible' : ''}`}
              >
                {team.band ? BAND_LABEL[team.band] : ''}
              </span>
              <span
                className={`text-sm text-text-2 ${shuffling ? 'invisible' : ''}`}
              >
                <Coins value={team.price} />
              </span>
            </button>
          )
        })}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-loss">
          {error}
        </p>
      ) : null}
      {picked.length > 0 ? (
        <div className="flex items-center gap-2">
          <span className="text-sm text-text-3">Your picks</span>
          {picked.map((t) => (
            <TeamAvatar
              key={t.teamId}
              ticker={t.ticker}
              color={t.color}
              secondary={t.secondary}
              size="sm"
              alt={t.fullName}
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}

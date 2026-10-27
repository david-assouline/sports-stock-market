import AsyncStorage from '@react-native-async-storage/async-storage'
import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'

import { draftDay, type DraftResult, type DraftState } from '@/lib/draft-rules'
import { getInstallToken } from '@/lib/install-token'
import { errorMessage, supabase } from '@/lib/supabase'

export * from '@/lib/draft-rules'

/**
 * Daily Draft calls. Guests play on the install token; signed-in players on
 * their account, passing the token so today's guest draft comes along.
 */
export async function startDraft(): Promise<DraftState> {
  const token = await getInstallToken()
  const { data, error } = await supabase.rpc('start_draft', { p_token: token })
  if (error) throw new Error(errorMessage(error))
  return data as DraftState
}

export async function pickDraft(
  id: string,
  spin: number,
  teamId: string
): Promise<DraftState> {
  const token = await getInstallToken()
  const { data, error } = await supabase.rpc('pick_draft', {
    p_id: id,
    p_token: token,
    p_spin: spin,
    p_team: teamId,
  })
  if (error) throw new Error(errorMessage(error))
  return data as DraftState
}

export async function getDraft(id: string): Promise<DraftResult | null> {
  const { data, error } = await supabase.rpc('get_draft', { p_id: id })
  if (error) throw new Error(errorMessage(error))
  return (data as DraftResult | null) ?? null
}

/**
 * After sign-up: earlier guest drafts on this install move to the account.
 * Best effort; false only when the call failed and is worth retrying.
 */
export async function claimDrafts(): Promise<boolean> {
  const token = await getInstallToken()
  const { error } = await supabase.rpc('claim_drafts', { p_token: token })
  return !error
}

type Finished = Extract<DraftResult, { status: 'live' | 'final' }>

function finished(result: DraftResult | null): Finished | null {
  return result && result.status !== 'open' ? result : null
}

interface Loaded {
  state: DraftState
  mine: Finished | null
  before: Finished | null
}

function asError(e: unknown): Error {
  return e instanceof Error ? e : new Error('Try again.')
}

/** Today's draft, its result once in, and the last earlier result. */
async function loadDraft(signedIn: boolean): Promise<Loaded> {
  if (signedIn) await claimDrafts().catch(() => false)
  const state = await startDraft()
  const [mine, before] = await Promise.all([
    state.submitted ? getDraft(state.id) : Promise.resolve(null),
    state.previousId
      ? getDraft(state.previousId).catch(() => null)
      : Promise.resolve(null),
  ])
  return { state, mine: finished(mine), before: finished(before) }
}

/** The draft screen's state: today's spins, picking, and the result. */
export function useDraft(signedIn: boolean) {
  const [state, setState] = useState<DraftState | null>(null)
  const [result, setResult] = useState<Finished | null>(null)
  const [previous, setPrevious] = useState<Finished | null>(null)
  const [loading, setLoading] = useState(true)
  const [picking, setPicking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const seq = useRef(0)

  const apply = useCallback((ticket: number, outcome: Loaded | Error) => {
    if (ticket !== seq.current) return
    if (outcome instanceof Error) setError(outcome.message)
    else {
      setState(outcome.state)
      setResult(outcome.mine)
      setPrevious(outcome.before)
      setError(null)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    const ticket = ++seq.current
    void loadDraft(signedIn).then(
      (loaded) => apply(ticket, loaded),
      (e: unknown) => apply(ticket, asError(e))
    )
  }, [signedIn, apply])

  const load = useCallback(async () => {
    const ticket = ++seq.current
    setLoading(true)
    setError(null)
    apply(ticket, await loadDraft(signedIn).catch(asError))
  }, [signedIn, apply])

  /** Picks a team for the next spin; resolves with the new state. */
  const pick = useCallback(
    async (spinIndex: number, teamId: string) => {
      if (!state || picking) return null
      setPicking(true)
      setError(null)
      try {
        const next = await pickDraft(state.id, spinIndex + 1, teamId)
        setState(next)
        if (next.submitted) setResult(finished(await getDraft(next.id)))
        return next
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Try again.')
        return null
      } finally {
        setPicking(false)
      }
    },
    [state, picking]
  )

  const refreshResult = useCallback(async () => {
    if (!state?.submitted) return
    try {
      setResult(finished(await getDraft(state.id)))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Try again.')
    }
  }, [state])

  return {
    state,
    result,
    previous,
    loading,
    picking,
    error,
    pick,
    reload: load,
    refreshResult,
  }
}

/** Day of the last draft this install finished, for the entry card. */
const DONE_KEY = 'sporty.draft-done.v1'

export async function markDraftDone(day: string) {
  try {
    await AsyncStorage.setItem(DONE_KEY, day)
  } catch {
    /* Only changes the entry card's wording. */
  }
}

/** True once today's draft is in (on this install); rechecked on focus. */
export function useDraftDoneToday(): boolean {
  const [done, setDone] = useState(false)
  useFocusEffect(
    useCallback(() => {
      let active = true
      void AsyncStorage.getItem(DONE_KEY)
        .then((day) => {
          if (active) setDone(day === draftDay())
        })
        .catch(() => {})
      return () => {
        active = false
      }
    }, [])
  )
  return done
}

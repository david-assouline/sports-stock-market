import AsyncStorage from '@react-native-async-storage/async-storage'
import { useCallback, useEffect, useState } from 'react'

import { trackEvent } from '@/lib/analytics'
import type { DailyShare } from '@/lib/game'
import { getInstallToken } from '@/lib/install-token'
import { errorMessage, supabase } from '@/lib/supabase'

/**
 * A guest's first gift. The server draws and holds one team per install
 * token (see install-token.ts) for 7 days; the device keeps the token and
 * what it was shown.
 * Nothing is granted until a new account claims it (see GameProvider).
 */
const KEY = 'sporty.guest-gift.v1'

export interface GuestGift {
  token: string
  share?: DailyShare & { expiresAt?: string }
  revealed?: boolean
}

let memory: GuestGift | null | undefined

async function read(): Promise<GuestGift | null> {
  if (memory !== undefined) return memory
  try {
    const raw = await AsyncStorage.getItem(KEY)
    const parsed = raw ? (JSON.parse(raw) as GuestGift) : null
    memory = parsed && typeof parsed.token === 'string' ? parsed : null
  } catch {
    memory = null
  }
  return memory
}

async function write(value: GuestGift | null) {
  memory = value
  try {
    if (value) await AsyncStorage.setItem(KEY, JSON.stringify(value))
    else await AsyncStorage.removeItem(KEY)
  } catch {
    /* Memory keeps working for this session. */
  }
}

function live(gift: GuestGift | null): GuestGift | null {
  const expires = gift?.share?.expiresAt
  // Past its 7 days the server draws again for the same token.
  if (gift?.share && expires && Date.parse(expires) <= Date.now())
    return { token: gift.token }
  return gift
}

/** Draws (or re-reads) the held gift for this install. */
export async function drawGuestGift(): Promise<GuestGift | null> {
  const stored = live(await read())
  if (stored?.share) return stored
  // A record from before the shared install token keeps its own token.
  const token = stored?.token ?? (await getInstallToken())
  const { data, error } = await supabase.rpc('draw_guest_gift', {
    p_token: token,
  })
  if (error) throw new Error(errorMessage(error))
  const result = data as (DailyShare & { claimed?: boolean }) | null
  if (!result || result.claimed || !result.teamId) {
    await write(null)
    return null
  }
  const next = { token, share: result, revealed: false }
  await write(next)
  return next
}

export async function markGuestGiftRevealed() {
  const stored = await read()
  if (stored?.share) await write({ ...stored, revealed: true })
}

/**
 * After sign-up: hands the held gift to the new account. Any answer from the
 * server is final (granted, expired, existing account), so the token goes;
 * a network failure keeps it for the next try. False only on that failure.
 */
export async function claimGuestGift(): Promise<boolean> {
  const stored = await read()
  if (!stored?.share) return true
  const { error } = await supabase.rpc('claim_guest_gift', {
    p_token: stored.token,
  })
  if (error) return false
  await write(null)
  void trackEvent({ name: 'guest_gift_claimed' })
  return true
}

/** The Market card's view of the guest gift. */
export function useGuestGift(enabled: boolean) {
  const [gift, setGift] = useState<GuestGift | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!enabled) return
    let active = true
    void read().then((g) => {
      if (active) setGift(live(g))
    })
    return () => {
      active = false
    }
  }, [enabled])
  const draw = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      const next = await drawGuestGift()
      setGift(next)
      return next
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Try again.')
      return null
    } finally {
      setBusy(false)
    }
  }, [])
  const reveal = useCallback(async () => {
    await markGuestGiftRevealed()
    setGift((g) => (g?.share ? { ...g, revealed: true } : g))
  }, [])
  return { gift, busy, error, draw, reveal }
}

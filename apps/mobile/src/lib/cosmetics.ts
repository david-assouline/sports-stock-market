import AsyncStorage from '@react-native-async-storage/async-storage'
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'

import { n, useQuery } from '@/lib/queries'
import { supabase } from '@/lib/supabase'

export type CosmeticKind = 'frame' | 'flair' | 'effect' | 'theme'

export interface ShopItem {
  key: string
  kind: CosmeticKind
  name: string
  detail: string
  /** Coins for a shop item; null for a pass item. */
  price: number | null
  /** Weekly challenges a pass item needs; null for a shop item. */
  passChallenges: number | null
  owned: boolean
  equipped: boolean
}

export interface Shop {
  balance: number
  equipped: Partial<Record<CosmeticKind, string>>
  items: ShopItem[]
  pass: {
    key: string
    name: string
    endsOn: string
    price: number
    owned: boolean
    progress: number
  } | null
}

async function rpc<T>(fn: string, args?: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new Error(error.message)
  return data as T
}

export async function fetchShop(): Promise<Shop> {
  const s = await rpc<{
    balance: number | string
    equipped: Shop['equipped'] | null
    items: {
      key: string
      kind: CosmeticKind
      name: string
      detail: string
      price: number | null
      pass_challenges: number | null
      owned: boolean
      equipped: boolean
    }[]
    pass: {
      key: string
      name: string
      ends_on: string
      price: number | string
      owned: boolean
      progress: number | string
    } | null
  }>('get_shop')
  return {
    balance: n(s.balance),
    equipped: s.equipped ?? {},
    items: s.items.map((i) => ({
      key: i.key,
      kind: i.kind,
      name: i.name,
      detail: i.detail,
      price: i.price,
      passChallenges: i.pass_challenges,
      owned: i.owned,
      equipped: i.equipped,
    })),
    pass: s.pass
      ? {
          key: s.pass.key,
          name: s.pass.name,
          endsOn: s.pass.ends_on,
          price: n(s.pass.price),
          owned: s.pass.owned,
          progress: n(s.pass.progress),
        }
      : null,
  }
}

export function useShop(enabled = true) {
  return useQuery('shop', fetchShop, enabled)
}

export const buyCosmetic = (key: string) =>
  rpc<number>('buy_cosmetic', { p_key: key })

export async function equipCosmetic(kind: CosmeticKind, key: string | null) {
  const equipped = await rpc<Shop['equipped']>('equip_cosmetic', {
    p_kind: kind,
    p_key: key,
  })
  setMyEffect(equipped.effect ?? null)
  return equipped
}

// ---------------------------------------------------------------------------
// The player's own sale effect, read where the trade sheet celebrates.
// ---------------------------------------------------------------------------

const EFFECT_KEY = 'sporty.effect'
let myEffect: string | null = null
const effectListeners = new Set<(e: string | null) => void>()

export function setMyEffect(effect: string | null) {
  myEffect = effect
  void (
    effect
      ? AsyncStorage.setItem(EFFECT_KEY, effect)
      : AsyncStorage.removeItem(EFFECT_KEY)
  ).catch(() => {})
  effectListeners.forEach((l) => l(effect))
}

export function useMyEffect() {
  const [effect, setEffect] = useState(myEffect)
  useEffect(() => {
    effectListeners.add(setEffect)
    if (myEffect === null)
      AsyncStorage.getItem(EFFECT_KEY)
        .then((v) => {
          if (v && myEffect === null) setEffect(v)
        })
        .catch(() => {})
    return () => {
      effectListeners.delete(setEffect)
    }
  }, [])
  return effect
}

// ---------------------------------------------------------------------------
// What other players wear (frames and flair), batched: every avatar on a
// screen asks for its player, and one request answers them all.
// ---------------------------------------------------------------------------

export interface Worn {
  frame: string | null
  flair: string | null
  /** Favorite team's colors and ticker, for the team frame and ticker tag. */
  color: string | null
  secondary: string | null
  ticker: string | null
}

const NONE: Worn = {
  frame: null,
  flair: null,
  color: null,
  secondary: null,
  ticker: null,
}
const TTL_MS = 5 * 60_000
const worn = new Map<string, { value: Worn; at: number }>()
const wornListeners = new Map<string, Set<() => void>>()
let queued = new Set<string>()
let timer: ReturnType<typeof setTimeout> | null = null

function flush() {
  timer = null
  const ids = [...queued]
  queued = new Set()
  for (let i = 0; i < ids.length; i += 200) {
    const page = ids.slice(i, i + 200)
    void rpc<Record<string, Partial<Worn>>>('get_player_cosmetics', {
      p_user_ids: page,
    })
      .then((map) => {
        const at = Date.now()
        for (const id of page) {
          worn.set(id, { value: { ...NONE, ...(map?.[id] ?? {}) }, at })
          wornListeners.get(id)?.forEach((l) => l())
        }
      })
      .catch(() => {})
  }
}

function request(userId: string) {
  queued.add(userId)
  if (!timer) timer = setTimeout(flush, 30)
}

/** Forget a player's look (after equipping, so their own avatar updates). */
export function refreshWorn(userId: string) {
  worn.delete(userId)
  request(userId)
}

function subscribeWorn(userId: string, onChange: () => void) {
  const set = wornListeners.get(userId) ?? new Set()
  set.add(onChange)
  wornListeners.set(userId, set)
  const hit = worn.get(userId)
  if (!hit || Date.now() - hit.at > TTL_MS) request(userId)
  return () => {
    set.delete(onChange)
  }
}

const noSubscription = () => () => {}

export function useWorn(userId: string | undefined): Worn {
  const subscribe = useCallback(
    (onChange: () => void) => subscribeWorn(userId ?? '', onChange),
    [userId]
  )
  return useSyncExternalStore(
    userId ? subscribe : noSubscription,
    () => (userId ? worn.get(userId)?.value : undefined) ?? NONE
  )
}

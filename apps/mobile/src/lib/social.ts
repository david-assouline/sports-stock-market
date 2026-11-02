import type { AvatarKey } from '@/lib/account'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Haptics from 'expo-haptics'
import { useEffect, useState } from 'react'
import { Alert } from 'react-native'

import { API_URL, useAuth } from '@/lib/auth'
import { inviteText, type InviteShareState } from '@/lib/invite-share'
import {
  fetchMarket,
  n,
  unwrap,
  useQuery,
  type League,
  type MarketTeam,
} from '@/lib/queries'
import { playerName } from '@/lib/player-name'
import { supabase } from '@/lib/supabase'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type Period = 'day' | 'week' | 'month' | 'all'
export type Scope = 'everyone' | 'following'
export type FollowKind = 'followers' | 'following'

export interface LeaderRow {
  avatarKey?: AvatarKey
  rank: number
  userId: string
  username: string
  totalValue: number
  gainPct: number
  isMe: boolean
  isFollowing: boolean
  /** Their biggest position by current value, for the row's crest. */
  topTeam?: MarketTeam
}

export interface PlayerHolding {
  teamId: string
  ticker: string
  teamName: string
  fullName: string
  league: League
  color: string
  quantity: number
  averageCost: number
  totalCost: number
  price: number
  value: number
}

export interface PlayerTrade {
  id: string
  type: 'BUY' | 'SELL'
  teamId: string
  ticker: string
  teamName: string
  league: League
  color: string
  quantity: number
  price: number
  amount: number
  createdAt: string
}

export interface PlayerProfile {
  avatarKey: AvatarKey
  /** Their My team (teams.id), which colors their profile header. */
  favoriteTeamId: string | null
  id: string
  username: string
  joinedAt: string
  totalValue: number
  cash: number
  gainPct: number
  rank: number
  followers: number
  following: number
  isMe: boolean
  isFollowing: boolean
  followsMe: boolean
  /** I blocked this player. Their profile shows only an unblock option. */
  isBlocked: boolean
  holdings: PlayerHolding[]
  recentTrades: PlayerTrade[]
}

export interface PlayerRow {
  avatarKey?: AvatarKey
  userId: string
  username: string
  isFollowing: boolean
  isMe: boolean
}

export interface MyReferral {
  code: string
  bonus: number
  invited: number
  completed: number
  earned: number
  canRedeem: boolean
  invitedBy: string | null
}

// ---------------------------------------------------------------------------
// Leaderboard
// ---------------------------------------------------------------------------

async function withAvatars<T extends { userId: string }>(
  rows: T[]
): Promise<(T & { avatarKey?: AvatarKey })[]> {
  if (!rows.length) return rows
  const { data, error } = await supabase.rpc('get_player_avatars', {
    p_user_ids: rows.map((row) => row.userId),
  })
  if (error) throw new Error(error.message)
  const avatars = data as Record<string, AvatarKey>
  return rows.map((row) => ({ ...row, avatarKey: avatars[row.userId] }))
}

/**
 * Each player's biggest holding by current value. Holdings are public game
 * data; a failed read just leaves the plain avatars.
 */
async function withTopTeams<T extends { userId: string }>(
  rows: T[]
): Promise<(T & { topTeam?: MarketTeam })[]> {
  if (!rows.length) return rows
  try {
    const ids = rows.map((row) => row.userId)
    const [market, holdings] = await Promise.all([
      fetchMarket(),
      (async () => {
        // PostgREST caps a response at 1000 rows, so page through.
        const all: { user_id: string; team_id: string; quantity: number }[] = []
        for (let from = 0; ; from += 1000) {
          const page = await unwrap(
            supabase
              .from('holdings')
              .select('user_id, team_id, quantity')
              .in('user_id', ids)
              .order('id')
              .range(from, from + 999)
          )
          all.push(...page)
          if (page.length < 1000) return all
        }
      })(),
    ])
    const teams = new Map(market.map((t) => [t.id, t]))
    const top = new Map<string, { team: MarketTeam; value: number }>()
    for (const h of holdings) {
      const team = teams.get(h.team_id)
      if (!team) continue
      const value = n(h.quantity) * team.price
      const best = top.get(h.user_id)
      if (!best || value > best.value) top.set(h.user_id, { team, value })
    }
    return rows.map((row) => ({ ...row, topTeam: top.get(row.userId)?.team }))
  } catch {
    return rows
  }
}

export function useLeaderboard(period: Period, scope: Scope, limit = 50) {
  return useQuery(
    `leaderboard:${period}:${scope}:${limit}`,
    async (): Promise<LeaderRow[]> => {
      const [rows, blocked] = await Promise.all([
        unwrap(
          supabase.rpc('get_leaderboard', {
            p_limit: limit,
            p_period: period,
            p_scope: scope,
          })
        ),
        myBlockedIds(),
      ])
      const board = await withAvatars(
        (
          rows as {
            rank: number
            user_id: string
            username: string | null
            total_value: number | string
            gain_pct: number | string
            is_me: boolean
            is_following: boolean
          }[]
        )
          .map((r) => ({
            rank: n(r.rank),
            userId: r.user_id,
            username: playerName(r.username),
            totalValue: n(r.total_value),
            gainPct: n(r.gain_pct),
            isMe: r.is_me,
            isFollowing: !!r.is_following,
          }))
          .filter((r) => !blocked.has(r.userId))
      )
      return withTopTeams(board)
    }
  )
}

// ---------------------------------------------------------------------------
// Players
// ---------------------------------------------------------------------------

interface ProfileJson {
  avatar_key: AvatarKey
  favorite_team_id?: string | null
  id: string
  username: string | null
  joined_at: string
  total_value: number | string
  cash: number | string
  gain_pct: number | string
  rank: number | string
  followers: number | string
  following: number | string
  is_me: boolean
  is_following: boolean
  follows_me: boolean
  holdings: {
    team_id: string
    ticker: string
    team_name: string
    full_name: string
    league: League
    color: string
    quantity: number | string
    average_cost: number | string
    total_cost: number | string
    price: number | string
    value: number | string
  }[]
  recent_trades: {
    id: string
    type: 'BUY' | 'SELL'
    team_id: string
    ticker: string
    team_name: string
    league: League
    color: string
    quantity: number | string
    price: number | string
    amount: number | string
    created_at: string
  }[]
}

export function usePlayerProfile(userId: string | undefined) {
  return useQuery(
    `player:${userId}`,
    async (): Promise<PlayerProfile> => {
      const [{ data, error }, blocked] = await Promise.all([
        supabase.rpc('get_player_profile', { p_user_id: userId ?? '' }),
        myBlockedIds(),
      ])
      if (error) throw new Error(error.message)
      if (!data) throw new Error('Player not found.')
      const p = data as ProfileJson
      return {
        id: p.id,
        avatarKey: p.avatar_key,
        favoriteTeamId: p.favorite_team_id ?? null,
        username: playerName(p.username),
        joinedAt: p.joined_at,
        totalValue: n(p.total_value),
        cash: n(p.cash),
        gainPct: n(p.gain_pct),
        rank: n(p.rank),
        followers: n(p.followers),
        following: n(p.following),
        isMe: p.is_me,
        isFollowing: p.is_following,
        followsMe: p.follows_me,
        isBlocked: blocked.has(p.id),
        holdings: (p.holdings ?? []).map((h) => ({
          teamId: h.team_id,
          ticker: h.ticker,
          teamName: h.team_name,
          fullName: h.full_name,
          league: h.league,
          color: h.color,
          quantity: n(h.quantity),
          averageCost: n(h.average_cost),
          totalCost: n(h.total_cost),
          price: n(h.price),
          value: n(h.value),
        })),
        recentTrades: (p.recent_trades ?? []).map((t) => ({
          id: t.id,
          type: t.type,
          teamId: t.team_id,
          ticker: t.ticker,
          teamName: t.team_name,
          league: t.league,
          color: t.color,
          quantity: n(t.quantity),
          price: n(t.price),
          amount: n(t.amount),
          createdAt: t.created_at,
        })),
      }
    },
    !!userId
  )
}

export function useMyPlayerProfile() {
  const { session } = useAuth()
  return usePlayerProfile(session?.user.id)
}

export function usePlayerSearch(query: string) {
  const q = query.trim()
  return useQuery(
    `search:${q}`,
    async (): Promise<PlayerRow[]> => {
      const [rows, blocked] = await Promise.all([
        unwrap(supabase.rpc('search_players', { p_query: q, p_limit: 20 })),
        myBlockedIds(),
      ])
      return withAvatars(
        (
          rows as {
            user_id: string
            username: string | null
            is_following: boolean
          }[]
        )
          .map((r) => ({
            userId: r.user_id,
            username: playerName(r.username),
            isFollowing: r.is_following,
            isMe: false,
          }))
          .filter((r) => !blocked.has(r.userId))
      )
    },
    q.length >= 2
  )
}

export function useFollowList(userId: string | undefined, kind: FollowKind) {
  return useQuery(
    `follows:${userId}:${kind}`,
    async (): Promise<PlayerRow[]> => {
      const [rows, blocked] = await Promise.all([
        unwrap(
          supabase.rpc('get_follow_list', {
            p_user_id: userId ?? '',
            p_kind: kind,
          })
        ),
        myBlockedIds(),
      ])
      return withAvatars(
        (
          rows as {
            user_id: string
            username: string | null
            is_following: boolean
            is_me: boolean
          }[]
        )
          .map((r) => ({
            userId: r.user_id,
            username: playerName(r.username),
            isFollowing: r.is_following,
            isMe: r.is_me,
          }))
          .filter((r) => !blocked.has(r.userId))
      )
    },
    !!userId
  )
}

// ---------------------------------------------------------------------------
// Following
// ---------------------------------------------------------------------------

export async function setFollowing(followeeId: string, follow: boolean) {
  const { data } = await supabase.auth.getSession()
  const me = data.session?.user.id
  if (!me) throw new Error('Sign in to follow players.')
  const { error } = follow
    ? await supabase
        .from('follows')
        .insert({ follower_id: me, followee_id: followeeId })
    : await supabase
        .from('follows')
        .delete()
        .match({ follower_id: me, followee_id: followeeId })
  // 23505: already following (double tap or a stale list). Same end state.
  if (error && error.code !== '23505') {
    console.warn('[follow] failed', error)
    throw new Error('Could not update. Try again.')
  }
}

/**
 * Optimistic follow toggle. Shows the new state immediately, reverts on error,
 * and resyncs whenever the server value changes (refetch on focus).
 */
export function useFollowToggle(userId: string, following: boolean) {
  const [override, setOverride] = useState<boolean | null>(null)
  const [prev, setPrev] = useState(following)
  const [busy, setBusy] = useState(false)
  if (prev !== following) {
    setPrev(following)
    setOverride(null)
  }
  const current = override ?? following

  const toggle = async () => {
    if (busy) return
    const next = !current
    setOverride(next)
    setBusy(true)
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    try {
      await setFollowing(userId, next)
    } catch (error) {
      setOverride(!next)
      Alert.alert(
        'Could not update follow',
        error instanceof Error ? error.message : 'Try again.'
      )
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {}
      )
    } finally {
      setBusy(false)
    }
  }

  return { following: current, changed: current !== following, busy, toggle }
}

// ---------------------------------------------------------------------------
// Blocking and reporting (App Store guideline 1.2)
// ---------------------------------------------------------------------------

/** Players I blocked. RLS only returns my own rows. */
async function myBlockedIds(): Promise<Set<string>> {
  const { data, error } = await supabase
    .from('player_blocks')
    .select('blocked_id')
  if (error) throw new Error(error.message)
  return new Set((data as { blocked_id: string }[]).map((r) => r.blocked_id))
}

/** Blocks a player and removes follows in both directions. */
export async function blockPlayer(userId: string) {
  const { error } = await supabase.rpc('block_player', { p_user_id: userId })
  if (error) {
    if (error.code === 'P0001') throw new Error(error.message)
    console.warn('[block] failed', error)
    throw new Error('Could not block this player. Try again.')
  }
}

export async function unblockPlayer(userId: string) {
  const { data } = await supabase.auth.getSession()
  const me = data.session?.user.id
  if (!me) throw new Error('Sign in to unblock players.')
  const { error } = await supabase
    .from('player_blocks')
    .delete()
    .match({ blocker_id: me, blocked_id: userId })
  if (error) {
    console.warn('[unblock] failed', error)
    throw new Error('Could not unblock this player. Try again.')
  }
}

export const REPORT_REASONS = [
  { key: 'username', label: 'Offensive username' },
  { key: 'harassment', label: 'Harassment or abuse' },
  { key: 'cheating', label: 'Cheating or exploiting' },
  { key: 'other', label: 'Something else' },
] as const

export type ReportReason = (typeof REPORT_REASONS)[number]['key']

class ReportError extends Error {}

/** Sends a report to the website, which stores it and emails the admin. */
export async function reportPlayer(
  playerId: string,
  reason: ReportReason,
  details: string
) {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error('You are signed out. Sign in again.')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15_000)
  try {
    const res = await fetch(`${API_URL}/api/report`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        playerId,
        reason,
        details: details.trim() || undefined,
      }),
      signal: controller.signal,
    })
    const body = (await res.json().catch(() => null)) as {
      received?: boolean
      error?: string
    } | null
    if (!res.ok || body?.received !== true) {
      throw new ReportError(
        body?.error ?? 'Could not send the report. Try again.'
      )
    }
  } catch (error) {
    if (error instanceof ReportError) throw error
    throw new Error('Could not send the report. Check your connection.')
  } finally {
    clearTimeout(timer)
  }
}

// ---------------------------------------------------------------------------
// Referrals
// ---------------------------------------------------------------------------

/** Shares in the gift each player gets once the invited player first trades. */
export const INVITE_GIFT_SHARES = 25

export function inviteUrl(code: string) {
  return `https://www.sportystocks.com/i/${code}`
}

export function inviteMessage(code: string, shareName?: string | null) {
  return inviteText(inviteUrl(code), INVITE_GIFT_SHARES, shareName)
}

/** The gifted share held on my invite, or the ones I could add. */
export function useInviteShare() {
  const { session } = useAuth()
  const uid = session?.user.id
  return useQuery(
    `invite-share:${uid}`,
    async () =>
      (await unwrap(supabase.rpc('get_invite_share'))) as InviteShareState,
    !!uid
  )
}

/** Moves one gifted share onto my invite. Server errors are player-facing. */
export async function holdInviteShare(teamId: string) {
  return (await unwrap(
    supabase.rpc('hold_invite_share', { p_team: teamId })
  )) as InviteShareState
}

/** Takes the held share back into my portfolio. */
export async function cancelInviteShare() {
  return (await unwrap(supabase.rpc('cancel_invite_share'))) as InviteShareState
}

export function useMyReferral() {
  const { session } = useAuth()
  const uid = session?.user.id
  return useQuery(
    `referral:${uid}`,
    async (): Promise<MyReferral> => {
      const r = (await unwrap(supabase.rpc('get_my_referral'))) as {
        code: string
        bonus: number | string
        invited: number | string
        completed: number | string
        earned: number | string
        can_redeem: boolean
        invited_by: string | null
      }
      return {
        code: r.code,
        bonus: n(r.bonus),
        invited: n(r.invited),
        completed: n(r.completed),
        earned: n(r.earned),
        canRedeem: r.can_redeem,
        invitedBy: r.invited_by,
      }
    },
    !!uid
  )
}

export async function getMyReferralStatus() {
  const { data, error } = await supabase.rpc('get_my_referral')
  if (error || !data) return null
  return data as { can_redeem: boolean }
}

export async function redeemReferralCode(code: string) {
  const { data, error } = await supabase.rpc('redeem_referral_code', {
    p_code: code.trim(),
  })
  if (error) {
    // P0001 = our own RAISE EXCEPTION with a player-facing message.
    if (error.code === 'P0001') throw new Error(error.message)
    console.warn('[referral] unexpected error', error)
    throw new Error('Could not use that code. Try again in a moment.')
  }
  return data as {
    referrer_id: string
    referrer_username: string
    status: string
    /** The inviter's held share, when this account received it. */
    invite_share?: { teamName: string } | null
  }
}

/** Emails an invite from the website, which holds the mail key. */
export async function sendEmailInvite(email: string) {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error('You are signed out. Sign in again.')

  const res = await fetch(`${API_URL}/api/invite/email`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: email.trim() }),
  })
  const body = (await res.json().catch(() => null)) as {
    ok?: boolean
    error?: string
  } | null
  if (!res.ok || !body?.ok) {
    throw new Error(body?.error ?? 'Could not send the invite. Try again.')
  }
}

// ---------------------------------------------------------------------------
// Pending invite code (from a deep link or the sign-up form), kept on device
// until there is a session to redeem it with.
// ---------------------------------------------------------------------------

const PENDING_KEY = 'sporty.pendingInvite'
const listeners = new Set<(code: string | null) => void>()
let pendingInvite: string | null = null
let pendingLoaded = false

export function normalizeInviteCode(raw: string) {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 16)
}

export function setPendingInvite(code: string | null) {
  const clean = code ? normalizeInviteCode(code) : ''
  pendingInvite = clean || null
  pendingLoaded = true
  void (
    clean
      ? AsyncStorage.setItem(PENDING_KEY, clean)
      : AsyncStorage.removeItem(PENDING_KEY)
  ).catch(() => {})
  listeners.forEach((listener) => listener(pendingInvite))
}

function subscribe(listener: (code: string | null) => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function usePendingInvite(): string | null {
  const [code, setCode] = useState(pendingInvite)

  useEffect(() => {
    const unsubscribe = subscribe(setCode)
    if (!pendingLoaded) {
      AsyncStorage.getItem(PENDING_KEY)
        .then((stored) => {
          if (pendingLoaded) return
          pendingInvite = stored ? normalizeInviteCode(stored) || null : null
          pendingLoaded = true
          listeners.forEach((listener) => listener(pendingInvite))
        })
        .catch(() => {
          pendingLoaded = true
        })
    }
    return unsubscribe
  }, [])

  return code
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

export function timeAgo(iso: string, now = Date.now()): string {
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return ''
  const s = Math.max(0, Math.round((now - then) / 1000))
  if (s < 60) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.round(h / 24)
  if (d < 7) return `${d}d ago`
  return new Date(then).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
}

export interface RankNeighbor {
  myRank: number
  players: number
  /** The player to pass next, or null at #1. */
  next: {
    userId: string
    username: string
    rank: number
    coinsToPass: number
    isFollowing: boolean
  } | null
}

/** This week's rank and the player just ahead (a friend if one is close). */
export function useRankNeighbor(enabled = true) {
  return useQuery(
    'rank-neighbor',
    async (): Promise<RankNeighbor | null> => {
      const rows = (await unwrap(supabase.rpc('get_rank_neighbor'))) as {
        my_rank: number | string
        players: number | string
        user_id: string | null
        username: string | null
        their_rank: number | string | null
        coins_to_pass: number | string | null
        is_following: boolean
      }[]
      const r = rows[0]
      if (!r) return null
      return {
        myRank: n(r.my_rank),
        players: n(r.players),
        next:
          r.user_id && r.coins_to_pass !== null
            ? {
                userId: r.user_id,
                username: playerName(r.username),
                rank: n(r.their_rank),
                coinsToPass: n(r.coins_to_pass),
                isFollowing: r.is_following,
              }
            : null,
      }
    },
    enabled
  )
}

import AsyncStorage from '@react-native-async-storage/async-storage'
import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Alert } from 'react-native'

import { trackEvent } from '@/lib/analytics'
import { n, useQuery } from '@/lib/queries'
import { rankMembers, type GroupMember, type Standing } from '@/lib/group-rank'
import { supabase } from '@/lib/supabase'

export { rankMembers, type GroupMember, type Standing }

export const GROUP_MEMBER_LIMIT = 50

export interface GroupSummary {
  id: string
  name: string
  members: number
  myRank: number
  /** My % change since joining. */
  myGain: number
}

export interface Group {
  id: string
  name: string
  code: string
  isOwner: boolean
  members: GroupMember[]
}

export function groupInviteUrl(code: string) {
  return `https://www.sportystocks.com/i/${code}`
}

export function groupInviteMessage(name: string, code: string) {
  return `Join my group "${name}" on Sporty Stocks: we're ranked by how our team stocks do. ${groupInviteUrl(code)}`
}

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new Error(error.message)
  return data as T
}

export function useMyGroups(enabled = true) {
  return useQuery(
    'groups:mine',
    async (): Promise<GroupSummary[]> => {
      const rows = await rpc<
        {
          id: string
          name: string
          members: number
          my_rank: number
          my_gain: number | string
        }[]
      >('get_my_groups')
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        members: n(r.members),
        myRank: n(r.my_rank),
        myGain: n(r.my_gain),
      }))
    },
    enabled
  )
}

export function useGroup(id: string) {
  return useQuery(`group:${id}`, async (): Promise<Group> => {
    const g = await rpc<{
      id: string
      name: string
      code: string
      is_owner: boolean
      members: {
        user_id: string
        username: string
        total_value: number | string
        gain_since_join: number | string
        gain_week: number | string
        is_me: boolean
        is_owner: boolean
      }[]
    }>('get_group', { p_group: id })
    return {
      id: g.id,
      name: g.name,
      code: g.code,
      isOwner: g.is_owner,
      members: g.members.map((m) => ({
        userId: m.user_id,
        username: m.username,
        totalValue: n(m.total_value),
        gainSinceJoin: n(m.gain_since_join),
        gainWeek: n(m.gain_week),
        isMe: m.is_me,
        isOwner: m.is_owner,
      })),
    }
  })
}

export const createGroup = (name: string) =>
  rpc<{ id: string; code: string; name: string }>('create_group', {
    p_name: name,
  })
export const joinGroup = (code: string) =>
  rpc<{ id: string; name: string; joined: boolean }>('join_group', {
    p_code: code,
  })
export const leaveGroup = (id: string) =>
  rpc<{ left: boolean }>('leave_group', { p_group: id })
export const removeGroupMember = (id: string, userId: string) =>
  rpc<{ removed: boolean }>('remove_group_member', {
    p_group: id,
    p_user: userId,
  })
export const renameGroup = (id: string, name: string) =>
  rpc<{ name: string }>('rename_group', { p_group: id, p_name: name })

// ---------------------------------------------------------------------------
// A group link opened before sign-up waits here until the account exists.
// ---------------------------------------------------------------------------

const PENDING_KEY = 'sporty.pendingGroup'
const listeners = new Set<(code: string | null) => void>()
let pendingGroup: string | null = null
let pendingLoaded = false

export function setPendingGroup(code: string | null) {
  pendingGroup = code ? code.toUpperCase() : null
  pendingLoaded = true
  void (
    pendingGroup
      ? AsyncStorage.setItem(PENDING_KEY, pendingGroup)
      : AsyncStorage.removeItem(PENDING_KEY)
  ).catch(() => {})
  listeners.forEach((listener) => listener(pendingGroup))
}

function usePendingGroup(): string | null {
  const [code, setCode] = useState(pendingGroup)
  useEffect(() => {
    listeners.add(setCode)
    if (!pendingLoaded)
      AsyncStorage.getItem(PENDING_KEY)
        .then((stored) => {
          if (pendingLoaded) return
          pendingGroup = stored || null
          pendingLoaded = true
          listeners.forEach((listener) => listener(pendingGroup))
        })
        .catch(() => {
          pendingLoaded = true
        })
    return () => {
      listeners.delete(setCode)
    }
  }, [])
  return code
}

/** Joins a pending group once the player is signed in and onboarded. */
export function useJoinPendingGroup(
  userId: string | undefined,
  ready: boolean,
  /** The current route; the /i/CODE loading screen is replaced, not stacked. */
  pathname: string
) {
  const code = usePendingGroup()
  const attempted = useRef<string | null>(null)
  useEffect(() => {
    if (!userId || !code || !ready) return
    const attempt = `${userId}:${code}`
    if (attempted.current === attempt) return
    attempted.current = attempt
    joinGroup(code)
      .then((group) => {
        setPendingGroup(null)
        if (group.joined)
          void trackEvent({ name: 'group_joined', source: 'link' })
        const go = pathname.startsWith('/i/') ? router.replace : router.push
        go({ pathname: '/groups/[id]', params: { id: group.id } })
      })
      .catch((error: unknown) => {
        setPendingGroup(null)
        Alert.alert(
          'Could not join the group',
          error instanceof Error ? error.message : 'Try the link again.'
        )
      })
  }, [code, userId, ready, pathname])
}

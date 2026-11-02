import { duelLeader, recordLabel, type DuelRecord } from '@/lib/duel-labels'
import { n, useQuery } from '@/lib/queries'
import { playerName } from '@/lib/player-name'
import { supabase } from '@/lib/supabase'

export interface Duel {
  id: string
  weekStart: string
  status: 'pending' | 'accepted' | 'settled'
  /** The friend challenged me (and a pending duel waits on my answer). */
  incoming: boolean
  friendId: string
  friend: string
  /** % change since the duel was accepted; null until then. */
  myPct: number | null
  theirPct: number | null
  result: 'won' | 'lost' | 'tie' | null
}

export interface MyDuels {
  weekStart: string
  duels: Duel[]
  record: DuelRecord
}

const record = (r: Record<string, unknown> | null | undefined): DuelRecord => ({
  wins: n((r?.wins as number) ?? 0),
  losses: n((r?.losses as number) ?? 0),
  ties: n((r?.ties as number) ?? 0),
})

async function rpc<T>(fn: string, args?: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new Error(error.message)
  return data as T
}

/** This week's head-to-heads (live scores) and last week's results. */
export function useMyDuels(enabled = true) {
  return useQuery(
    'duels:mine',
    async (): Promise<MyDuels> => {
      const d = await rpc<{
        week_start: string
        duels: {
          id: string
          week_start: string
          status: Duel['status']
          incoming: boolean
          friend_id: string
          friend: string | null
          my_pct: number | string | null
          their_pct: number | string | null
          result: Duel['result']
        }[]
        record: Record<string, unknown>
      }>('get_my_duels')
      return {
        weekStart: d.week_start,
        record: record(d.record),
        duels: d.duels.map((x) => ({
          id: x.id,
          weekStart: x.week_start,
          status: x.status,
          incoming: x.incoming,
          friendId: x.friend_id,
          friend: playerName(x.friend),
          myPct: x.my_pct === null ? null : n(x.my_pct),
          theirPct: x.their_pct === null ? null : n(x.their_pct),
          result: x.result,
        })),
      }
    },
    enabled
  )
}

export function useDuelRecord(userId: string | undefined) {
  return useQuery(
    `duels:record:${userId}`,
    async () => record(await rpc('get_duel_record', { p_user: userId ?? '' })),
    !!userId
  )
}

export const challengeFriend = (userId: string) =>
  rpc<string>('challenge_friend', { p_user: userId })

export const respondDuel = (duelId: string, accept: boolean) =>
  rpc<string>('respond_duel', { p_duel: duelId, p_accept: accept })

export { duelLeader, recordLabel, type DuelRecord }

export interface GroupMember {
  userId: string
  username: string
  totalValue: number
  gainSinceJoin: number
  gainWeek: number
  isMe: boolean
  isOwner: boolean
}

export type Standing = 'since' | 'week'

/** Members ranked for one standing; ties share a rank (1, 2, 2, 4). */
export function rankMembers(members: GroupMember[], standing: Standing) {
  const gain = (m: GroupMember) =>
    standing === 'since' ? m.gainSinceJoin : m.gainWeek
  const sorted = [...members].sort(
    (a, b) => gain(b) - gain(a) || a.username.localeCompare(b.username)
  )
  return sorted.map((member, i) => {
    const first = sorted.findIndex((m) => gain(m) === gain(member))
    return { member, rank: (first === -1 ? i : first) + 1, gain: gain(member) }
  })
}

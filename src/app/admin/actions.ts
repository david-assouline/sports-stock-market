'use server'

import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { runSeasonPayout } from '@/lib/services/season-payout'

const ADMIN_USER_IDS = (process.env.ADMIN_USER_IDS ?? '')
  .split(',')
  .map((id) => id.trim())
  .filter(Boolean)

function isAdmin(userId: string): boolean {
  return ADMIN_USER_IDS.includes(userId)
}

const SeasonPayoutSchema = z.object({
  sport: z.enum(['NFL', 'NBA', 'NHL', 'MLB']),
  championTeamId: z.string().uuid(),
  seasonYear: z.number().int().min(2020).max(2030),
  payoutPerShare: z.number().positive().optional().default(100),
})

export async function triggerSeasonPayout(
  input: z.infer<typeof SeasonPayoutSchema>
) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user || !isAdmin(user.id)) {
    throw new Error('Unauthorized')
  }

  const validated = SeasonPayoutSchema.parse(input)
  return runSeasonPayout({ ...validated, triggeredBy: user.id })
}

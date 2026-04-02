'use server'

import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { runSeasonPayout } from '@/lib/services/season-payout'

const ADMIN_USER_ID =
  process.env.ADMIN_USER_ID ?? 'da780c1e-9b6f-4165-9cc1-ee79194def73'

function isAdmin(userId: string): boolean {
  return userId === ADMIN_USER_ID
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

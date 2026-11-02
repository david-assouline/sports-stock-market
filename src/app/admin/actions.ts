'use server'

import { createClient as createServiceClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { runSeasonPayout } from '@/lib/services/season-payout'
import { sendSeasonPayoutEmails } from '@/lib/services/season-payout-emails'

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
  // When the title was decided. A late payout needs it so positions opened
  // for the next season aren't retired for nothing.
  purchasedBefore: z.string().datetime().optional(),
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
  const result = await runSeasonPayout({ ...validated, triggeredBy: user.id })
  if (result.status !== 'COMPLETED') return { ...result, emails: null }
  // The payout push needs nothing here: send-notifications picks it up.
  // An email failure must not read as a failed payout; rerun it with
  // scripts/send-season-payout-emails.ts.
  const emails = await sendSeasonPayoutEmails(result.payoutId).catch(
    (error: unknown) => ({
      status: 'failed' as const,
      errors: [error instanceof Error ? error.message : String(error)],
    })
  )
  return { ...result, emails }
}

const SportTradingSchema = z.object({
  sport: z.enum(['NFL', 'NBA', 'NHL', 'MLB']),
  open: z.boolean(),
})

/**
 * Close a sport's trading the moment its title is decided, or reopen it
 * (books pulled the futures market mid-playoffs and the price job closed it).
 * A completed season payout reopens trading by itself.
 */
export async function setSportTrading(
  input: z.infer<typeof SportTradingSchema>
) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user || !isAdmin(user.id)) throw new Error('Unauthorized')

  const { sport, open } = SportTradingSchema.parse(input)
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase configuration not found')
  const service = createServiceClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { error } = await service
    .from('sport_settings')
    .update(
      open
        ? { trading_closed_at: null, trading_closed_reason: null }
        : {
            trading_closed_at: new Date().toISOString(),
            trading_closed_reason: 'Closed from /admin.',
          }
    )
    .eq('sport', sport)
  if (error) throw new Error(error.message)
}

const SportReturnSchema = z.object({
  sport: z.enum(['NFL', 'NBA', 'NHL', 'MLB']),
  returnsOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  returnsLabel: z.string().trim().min(1).max(40).nullable(),
})

/**
 * When an off-season sport is due back ("Mar 25 for Opening Day"). The app
 * shows it in the sport's place and players can ask for a reminder; switching
 * the sport back on sends that reminder.
 */
export async function setSportReturn(input: z.infer<typeof SportReturnSchema>) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user || !isAdmin(user.id)) throw new Error('Unauthorized')

  const { sport, returnsOn, returnsLabel } = SportReturnSchema.parse(input)
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase configuration not found')
  const service = createServiceClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { error } = await service
    .from('sport_settings')
    .update({ returns_on: returnsOn, returns_label: returnsLabel })
    .eq('sport', sport)
  if (error) throw new Error(error.message)
}

import { redirect } from 'next/navigation'
import { Lock } from 'lucide-react'
import { z } from 'zod'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { Coins } from '@/components/coin'
import { createClient } from '@/lib/supabase/server'
import { getSupportedSports } from '@/lib/config/sports'
import {
  ActivationCohorts,
  cohortSchema,
  type Cohort,
} from './activation-cohorts'
import { SeasonPayoutForm } from './season-payout-form'
import {
  SportTradingControls,
  type SportTradingState,
} from './sport-trading-controls'
import type { Sport, SeasonPayoutStatus } from '@/lib/supabase/types'

export const metadata = {
  robots: 'noindex, nofollow',
  title: 'Admin Panel',
}

const ADMIN_USER_ID =
  process.env.ADMIN_USER_ID ?? 'da780c1e-9b6f-4165-9cc1-ee79194def73'

type SeasonPayout = {
  id: string
  sport: Sport
  season_year: number
  champion_team_id: string
  payout_per_share: number
  total_users_affected: number
  total_winner_users: number
  total_amount_paid: number
  status: SeasonPayoutStatus
  error_message: string | null
  started_at: string
  completed_at: string | null
}

type Team = {
  id: string
  full_name: string
  team_abbreviation: string
  sport: string
}

const SPORTS: Sport[] = ['NFL', 'NBA', 'NHL', 'MLB']

export default async function AdminPage() {
  // Auth check — redirect non-admins home
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user || user.id !== ADMIN_USER_ID) {
    redirect('/')
  }

  // Service role client needed to bypass RLS on season_payouts
  const service = createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  // Counted per sport in the database rather than by reading every holding and
  // tallying here: PostgREST caps a response at 1000 rows, so the tally
  // undercounted as soon as a sport pushed the table past that.
  const [
    { data: teams },
    { data: payouts },
    sportCounts,
    { data: sportSettings },
    cohortResult,
  ] = await Promise.all([
    service
      .from('teams')
      .select('id, full_name, team_abbreviation, sport')
      .order('sport')
      .order('full_name'),
    service
      .from('season_payouts')
      .select('*')
      .order('started_at', { ascending: false })
      .limit(10),
    Promise.all(
      getSupportedSports().map(async (sport) => {
        const { count } = await service
          .from('holdings')
          .select('id', { count: 'exact', head: true })
          .eq('sport', sport)
        return [sport, count ?? 0] as const
      })
    ),
    service
      .from('sport_settings')
      .select(
        'sport, is_active, trading_closed_at, trading_closed_reason, returns_on, returns_label'
      )
      .order('sport'),
    service.rpc('get_activation_funnel', { p_weeks: 8 }),
  ])

  let cohorts: Cohort[] = []
  let cohortError: string | undefined
  const parsedCohorts = z.array(cohortSchema).safeParse(cohortResult.data)
  if (cohortResult.error || !parsedCohorts.success)
    cohortError = `Couldn't load cohorts: ${cohortResult.error?.message ?? 'unexpected shape'}`
  else cohorts = parsedCohorts.data

  // Holdings count per sport
  const holdingCounts: Record<string, number> = Object.fromEntries(sportCounts)

  // Enrich payouts with champion name
  const teamMap = new Map((teams ?? []).map((t: Team) => [t.id, t]))
  const enrichedPayouts = (payouts ?? []).map((p: SeasonPayout) => ({
    ...p,
    champion_name:
      teamMap.get(p.champion_team_id)?.full_name ?? p.champion_team_id,
  }))

  return (
    <main className="min-h-screen bg-background px-6 py-12 pt-[calc(3rem+var(--safe-area-top))]">
      <div className="mx-auto max-w-3xl space-y-10">
        {/* Header */}
        <div className="flex items-center gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-surface">
            <Lock className="h-5 w-5 text-foreground" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-3xl font-extrabold tracking-[-0.045em]">
              Admin
            </h1>
            <p className="truncate text-sm text-text-3">
              Restricted access &middot; {user.email}
            </p>
          </div>
        </div>

        {/* Holdings overview */}
        <section>
          <h2 className="mb-3 font-mono text-xs uppercase tracking-[0.12em] text-text-3">
            Current holdings by sport
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SPORTS.map((sport) => (
              <div key={sport} className="space-y-1 rounded-xl bg-surface p-4">
                <div className="font-mono text-xs tracking-[0.12em] text-text-3">
                  {sport}
                </div>
                <div className="text-3xl font-extrabold tracking-[-0.045em] tabular-nums">
                  {holdingCounts[sport] ?? 0}
                </div>
                <div className="text-xs text-text-3">holding rows</div>
              </div>
            ))}
          </div>
        </section>

        <ActivationCohorts cohorts={cohorts} error={cohortError} />

        <SportTradingControls
          sports={(sportSettings ?? []) as SportTradingState[]}
        />

        {/* Season payout form */}
        <SeasonPayoutForm teams={teams ?? []} />

        {/* Payout history */}
        {enrichedPayouts.length > 0 && (
          <section className="overflow-hidden rounded-xl bg-surface">
            <div className="border-b border-border p-5">
              <h2 className="font-bold">Season payout history</h2>
            </div>
            <div className="divide-y divide-border">
              {enrichedPayouts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-start justify-between gap-4 p-5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-semibold">
                      <span className="font-mono text-xs tracking-[0.12em]">
                        {p.sport}
                      </span>{' '}
                      {p.season_year} &mdash; {p.champion_name}
                    </div>
                    <div className="text-xs text-text-3">
                      {p.total_users_affected} users &middot;{' '}
                      <Coins value={Number(p.total_amount_paid)} decimals={2} />{' '}
                      paid &middot; <Coins value={Number(p.payout_per_share)} />
                      /share
                    </div>
                    {p.error_message && (
                      <div className="truncate text-xs text-loss">
                        {p.error_message}
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span
                      className={`rounded-sm px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] ${
                        p.status === 'FAILED'
                          ? 'bg-loss-soft text-loss'
                          : 'bg-background text-text-2'
                      }`}
                    >
                      {p.status}
                    </span>
                    <span className="text-xs text-text-3">
                      {new Date(p.started_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  )
}

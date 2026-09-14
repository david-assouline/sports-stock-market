import { redirect } from 'next/navigation'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { getSupportedSports } from '@/lib/config/sports'
import { SeasonPayoutForm } from './season-payout-form'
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
  // Auth check — redirect non-admins to dashboard
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user || user.id !== ADMIN_USER_ID) {
    redirect('/dashboard')
  }

  // Service role client needed to bypass RLS on season_payouts
  const service = createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  // Counted per sport in the database rather than by reading every holding and
  // tallying here: PostgREST caps a response at 1000 rows, so the tally
  // undercounted as soon as a sport pushed the table past that.
  const [{ data: teams }, { data: payouts }, sportCounts] = await Promise.all([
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
  ])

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
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-3xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center gap-3">
          <span className="text-2xl">🔒</span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Admin Panel</h1>
            <p className="text-sm text-muted-foreground">
              Restricted access &middot; {user.email}
            </p>
          </div>
        </div>

        {/* Holdings overview */}
        <div>
          <h2 className="text-sm font-medium text-muted-foreground mb-3 uppercase tracking-wider">
            Current Holdings by Sport
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {SPORTS.map((sport) => (
              <div
                key={sport}
                className="rounded-lg border bg-card p-4 space-y-1"
              >
                <div className="text-xs text-muted-foreground">{sport}</div>
                <div className="text-3xl font-bold tabular-nums">
                  {holdingCounts[sport] ?? 0}
                </div>
                <div className="text-xs text-muted-foreground">
                  holding rows
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Season payout form */}
        <SeasonPayoutForm teams={teams ?? []} />

        {/* Payout history */}
        {enrichedPayouts.length > 0 && (
          <div className="rounded-lg border bg-card overflow-hidden">
            <div className="p-4 border-b">
              <h2 className="font-semibold">Season Payout History</h2>
            </div>
            <div className="divide-y">
              {enrichedPayouts.map((p) => (
                <div
                  key={p.id}
                  className="p-4 flex items-start justify-between gap-4"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-medium text-sm">
                      {p.sport} {p.season_year} &mdash; {p.champion_name}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {p.total_users_affected} users &middot; $
                      {Number(p.total_amount_paid).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{' '}
                      paid &middot; ${p.payout_per_share}/share
                    </div>
                    {p.error_message && (
                      <div className="text-xs text-destructive truncate">
                        {p.error_message}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                        p.status === 'COMPLETED'
                          ? 'bg-green-500/10 text-green-500'
                          : p.status === 'FAILED'
                            ? 'bg-destructive/10 text-destructive'
                            : 'bg-yellow-500/10 text-yellow-500'
                      }`}
                    >
                      {p.status}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(p.started_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

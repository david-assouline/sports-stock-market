import { z } from 'zod'

// One row of get_activation_funnel (bigints arrive as numbers or strings).
const count = z.coerce.number().int().nonnegative()
export const cohortSchema = z.object({
  week_start: z.string(),
  accounts: count,
  onboarded: count,
  traded_24h: count,
  traded_ever: count,
  d1_eligible: count,
  d1_returned: count,
  d7_eligible: count,
  d7_returned: count,
})
export type Cohort = z.infer<typeof cohortSchema>

function share(part: number, whole: number) {
  return whole > 0 ? `${Math.round((part / whole) * 100)}%` : '–'
}

function weekLabel(isoDate: string) {
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

/**
 * Weekly sign-up cohorts: how many onboarded and traded, and how many came
 * back the day after (and a week after) their first visit. Day-1 and day-7
 * only count accounts old enough to have had the chance.
 */
export function ActivationCohorts({
  cohorts,
  error,
}: {
  cohorts: Cohort[]
  error?: string
}) {
  const columns = [
    'Week of',
    'Accounts',
    'Onboarded',
    'Traded in 24h',
    'Came back day 1',
    'Came back day 7',
  ]
  return (
    <section className="overflow-hidden rounded-xl bg-surface">
      <div className="border-b border-border p-5">
        <h2 className="font-bold">Weekly cohorts</h2>
        <p className="mt-0.5 text-xs text-text-3">
          Real players only, by sign-up week (Toronto, Monday start).
        </p>
      </div>
      {error ? (
        <p className="p-5 text-sm text-loss">{error}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="text-left text-xs text-text-3">
                {columns.map((column) => (
                  <th key={column} className="whitespace-nowrap px-5 py-3">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {cohorts.map((c) => (
                <tr key={c.week_start}>
                  <td className="whitespace-nowrap px-5 py-3 font-semibold">
                    {weekLabel(c.week_start)}
                  </td>
                  <td className="px-5 py-3">{c.accounts}</td>
                  <td className="px-5 py-3">
                    {c.onboarded}{' '}
                    <span className="text-text-3">
                      {share(c.onboarded, c.accounts)}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    {c.traded_24h}{' '}
                    <span className="text-text-3">
                      {share(c.traded_24h, c.accounts)}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    {c.d1_returned}/{c.d1_eligible}{' '}
                    <span className="text-text-3">
                      {share(c.d1_returned, c.d1_eligible)}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    {c.d7_returned}/{c.d7_eligible}{' '}
                    <span className="text-text-3">
                      {share(c.d7_returned, c.d7_eligible)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

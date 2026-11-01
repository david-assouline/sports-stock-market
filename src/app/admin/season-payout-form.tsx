'use client'

import { useState, useTransition } from 'react'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { triggerSeasonPayout } from './actions'
import type { Sport } from '@/lib/supabase/types'
import { Coins } from '@/components/coin'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { SeasonPayoutResult } from '@/lib/services/season-payout'

type Team = {
  id: string
  full_name: string
  team_abbreviation: string
  sport: string
}

const SPORTS: Sport[] = ['NFL', 'NBA', 'NHL', 'MLB']

export function SeasonPayoutForm({ teams }: { teams: Team[] }) {
  const [isPending, startTransition] = useTransition()
  const [sport, setSport] = useState<Sport>('NFL')
  const [championTeamId, setChampionTeamId] = useState('')
  const [seasonYear, setSeasonYear] = useState(new Date().getFullYear())
  const [payoutPerShare, setPayoutPerShare] = useState(100)
  const [decidedAt, setDecidedAt] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [result, setResult] = useState<SeasonPayoutResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const filteredTeams = teams.filter((t) => t.sport === sport)
  const selectedTeam = teams.find((t) => t.id === championTeamId)

  function handleSportChange(newSport: Sport) {
    setSport(newSport)
    setChampionTeamId('')
    setResult(null)
    setError(null)
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!championTeamId) return
    setResult(null)
    setError(null)
    setConfirmOpen(true)
  }

  function handleConfirm() {
    setConfirmOpen(false)
    startTransition(async () => {
      try {
        const res = await triggerSeasonPayout({
          sport,
          championTeamId,
          seasonYear,
          payoutPerShare,
          // datetime-local is in the admin's own time zone.
          purchasedBefore: decidedAt
            ? new Date(decidedAt).toISOString()
            : undefined,
        })
        setResult(res)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error')
      }
    })
  }

  return (
    <>
      <section className="rounded-xl bg-surface">
        <div className="border-b border-border p-5">
          <h2 className="font-bold">Trigger season payout</h2>
          <p className="mt-1 text-sm text-text-2">
            Credits winners, retires all sport holdings, marks season complete.
            Cannot be undone.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5">
          {/* Sport selector */}
          <div className="space-y-1.5">
            <Label>Sport</Label>
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="Sport"
            >
              {SPORTS.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={sport === s}
                  onClick={() => handleSportChange(s)}
                  className={`inline-flex h-11 min-w-16 items-center justify-center rounded-lg px-4 font-mono text-xs font-semibold tracking-[0.12em] transition-colors ${
                    sport === s
                      ? 'bg-ink text-on-ink'
                      : 'bg-background text-text-2 hover:text-foreground'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Champion team */}
          <div className="space-y-1.5">
            <Label>Champion Team</Label>
            <Select
              value={championTeamId}
              onValueChange={setChampionTeamId}
              required
            >
              <SelectTrigger className="w-full rounded-lg bg-background data-[size=default]:h-11">
                <SelectValue placeholder="Select champion..." />
              </SelectTrigger>
              <SelectContent>
                {filteredTeams.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.full_name} ({t.team_abbreviation})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Season year + payout per share */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="year">Season Year</Label>
              <Input
                id="year"
                type="number"
                min={2020}
                max={2030}
                value={seasonYear}
                onChange={(e) => setSeasonYear(Number(e.target.value))}
                required
                className="h-11 rounded-lg bg-background"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="payout">Payout per share (SC)</Label>
              <Input
                id="payout"
                type="number"
                min={1}
                step={0.01}
                value={payoutPerShare}
                onChange={(e) => setPayoutPerShare(Number(e.target.value))}
                required
                className="h-11 rounded-lg bg-background"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="decided-at">Title decided at (late payouts)</Label>
            <Input
              id="decided-at"
              type="datetime-local"
              value={decidedAt}
              onChange={(e) => setDecidedAt(e.target.value)}
              aria-describedby="decided-at-help"
              className="h-11 rounded-lg bg-background"
            />
            <p id="decided-at-help" className="text-xs text-text-2">
              Only shares bought before this time are settled. Leave empty when
              paying out right after the title.
            </p>
          </div>

          <Button
            type="submit"
            disabled={!championTeamId || isPending}
            variant="destructive"
            className="w-full"
          >
            {isPending
              ? 'Processing...'
              : `Run ${sport} ${seasonYear} Season Payout`}
          </Button>
        </form>

        {/* Result */}
        {result && (
          <div
            role="status"
            className={`mx-5 mb-5 rounded-lg p-4 ${
              result.status === 'COMPLETED' ? 'bg-background' : 'bg-loss-soft'
            }`}
          >
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
              {result.status === 'COMPLETED' ? (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Payout completed
                </>
              ) : (
                <>
                  <AlertTriangle
                    className="h-4 w-4 text-loss"
                    aria-hidden="true"
                  />
                  <span className="text-loss">
                    Payout completed with errors
                  </span>
                </>
              )}
            </div>
            <div className="space-y-0.5 text-sm text-text-2">
              <div>Users affected: {result.totalUsersAffected}</div>
              <div>Winners paid: {result.totalWinnerUsers}</div>
              <div>
                Total paid out:{' '}
                <Coins value={result.totalAmountPaid} decimals={2} />
              </div>
              <div>Duration: {result.duration}</div>
            </div>
            {result.errors.length > 0 && (
              <div className="mt-2 space-y-1">
                {result.errors.map((e, i) => (
                  <div key={i} className="text-xs text-loss">
                    {e}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mx-5 mb-5 rounded-lg bg-loss-soft p-3 text-sm text-loss"
          >
            {error}
          </div>
        )}
      </section>

      {/* Confirmation dialog */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Season Payout</AlertDialogTitle>
            <AlertDialogDescription>
              This will credit{' '}
              <strong>
                <Coins value={payoutPerShare} />
                /share
              </strong>{' '}
              to all <strong>{sport}</strong> champion holders (
              {selectedTeam?.full_name}), then permanently retire{' '}
              <strong>all {sport} holdings</strong> across every user and mark{' '}
              the {seasonYear} season as complete.{' '}
              <strong>This cannot be undone.</strong>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirm}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Yes, run payout
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

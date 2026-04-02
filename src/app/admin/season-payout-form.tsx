'use client'

import { useState, useTransition } from 'react'
import { triggerSeasonPayout } from './actions'
import type { Sport } from '@/lib/supabase/types'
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
        })
        setResult(res)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error')
      }
    })
  }

  return (
    <>
      <div className="rounded-lg border bg-card">
        <div className="p-4 border-b">
          <h2 className="font-semibold">Trigger Season Payout</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Credits winners, retires all sport holdings, marks season complete.
            Cannot be undone.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {/* Sport selector */}
          <div className="space-y-1.5">
            <Label>Sport</Label>
            <div className="flex gap-2">
              {SPORTS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleSportChange(s)}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                    sport === s
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:text-foreground'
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
              <SelectTrigger>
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
          <div className="grid grid-cols-2 gap-4">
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
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="payout">Payout Per Share ($)</Label>
              <Input
                id="payout"
                type="number"
                min={1}
                step={0.01}
                value={payoutPerShare}
                onChange={(e) => setPayoutPerShare(Number(e.target.value))}
                required
              />
            </div>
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
            className={`mx-4 mb-4 rounded-lg p-4 border ${
              result.status === 'COMPLETED'
                ? 'bg-green-500/10 border-green-500/20'
                : 'bg-destructive/10 border-destructive/20'
            }`}
          >
            <div className="font-medium text-sm mb-2">
              {result.status === 'COMPLETED'
                ? '✓ Payout completed successfully'
                : '⚠ Payout completed with errors'}
            </div>
            <div className="text-sm text-muted-foreground space-y-0.5">
              <div>Users affected: {result.totalUsersAffected}</div>
              <div>Winners paid: {result.totalWinnerUsers}</div>
              <div>
                Total paid out: $
                {result.totalAmountPaid.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </div>
              <div>Duration: {result.duration}</div>
            </div>
            {result.errors.length > 0 && (
              <div className="mt-2 space-y-1">
                {result.errors.map((e, i) => (
                  <div key={i} className="text-xs text-destructive">
                    {e}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="mx-4 mb-4 rounded-lg p-3 bg-destructive/10 border border-destructive/20 text-sm text-destructive">
            {error}
          </div>
        )}
      </div>

      {/* Confirmation dialog */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Season Payout</AlertDialogTitle>
            <AlertDialogDescription>
              This will credit <strong>${payoutPerShare}/share</strong> to all{' '}
              <strong>{sport}</strong> champion holders (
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
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Yes, run payout
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

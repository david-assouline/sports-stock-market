'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { sportName } from '@sporty/brand'
import { setSportReturn, setSportTrading } from './actions'
import type { Sport } from '@/lib/supabase/types'
import { Button } from '@/components/ui/button'

export type SportTradingState = {
  sport: Sport
  is_active: boolean
  trading_closed_at: string | null
  trading_closed_reason: string | null
  returns_on: string | null
  returns_label: string | null
}

/**
 * Trading is closed from a sport's final until its payout, so a result that's
 * already known can't be traded. The price job closes it on its own once no
 * book lists the market; these buttons close it sooner or reopen it.
 */
export function SportTradingControls({
  sports,
}: {
  sports: SportTradingState[]
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function toggle(sport: Sport, open: boolean) {
    const verb = open ? 'Reopen' : 'Close'
    if (!window.confirm(`${verb} ${sportName(sport)} trading?`)) return
    setError(null)
    startTransition(async () => {
      try {
        await setSportTrading({ sport, open })
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not change trading')
      }
    })
  }

  function saveReturn(sport: Sport, form: FormData) {
    const on = String(form.get('returns_on') ?? '').trim()
    const label = String(form.get('returns_label') ?? '').trim()
    setError(null)
    startTransition(async () => {
      try {
        await setSportReturn({
          sport,
          returnsOn: on || null,
          returnsLabel: label || null,
        })
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not save the date')
      }
    })
  }

  return (
    <section className="overflow-hidden rounded-xl bg-surface">
      <div className="border-b border-border p-5">
        <h2 className="font-bold">Trading</h2>
        <p className="mt-1 text-sm text-text-2">
          Close a sport the moment its title is decided. A completed payout
          reopens it.
        </p>
      </div>
      <div className="divide-y divide-border">
        {sports.map((s) => {
          const closed = s.trading_closed_at !== null
          return (
            <div
              key={s.sport}
              className="flex items-center justify-between gap-4 p-5"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="text-sm font-semibold">
                  {sportName(s.sport)}{' '}
                  <span className="font-normal text-text-3">
                    &middot;{' '}
                    {!s.is_active ? 'Off season' : closed ? 'Closed' : 'Open'}
                  </span>
                </div>
                {!s.is_active && (
                  <form
                    className="flex flex-wrap items-center gap-2 pt-2"
                    action={(form) => saveReturn(s.sport, form)}
                  >
                    <label className="text-xs text-text-3">
                      Back on{' '}
                      <input
                        type="date"
                        name="returns_on"
                        defaultValue={s.returns_on ?? ''}
                        className="rounded border border-border bg-transparent px-2 py-1 text-xs"
                      />
                    </label>
                    <input
                      name="returns_label"
                      placeholder="Opening Day"
                      maxLength={40}
                      defaultValue={s.returns_label ?? ''}
                      className="w-32 rounded border border-border bg-transparent px-2 py-1 text-xs"
                    />
                    <Button
                      type="submit"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                    >
                      Save
                    </Button>
                  </form>
                )}
                {closed && (
                  <div className="text-xs text-text-3">
                    Since{' '}
                    {new Date(s.trading_closed_at!).toLocaleString('en-US', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                    {s.trading_closed_reason
                      ? ` · ${s.trading_closed_reason}`
                      : ''}
                  </div>
                )}
              </div>
              <Button
                variant={closed ? 'default' : 'outline'}
                size="sm"
                disabled={isPending}
                onClick={() => toggle(s.sport, closed)}
              >
                {closed ? 'Reopen' : 'Close'}
              </Button>
            </div>
          )
        })}
      </div>
      {error && <p className="px-5 pb-5 text-sm text-loss">{error}</p>}
    </section>
  )
}

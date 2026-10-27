import { sportName } from '@sporty/brand'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { Coins } from '@/components/coin'
import { LandingFooter } from '@/components/landing-footer'
import { SiteHeader } from '@/components/marketing/site-header'
import { TeamAvatar } from '@/components/team-avatar'

import { DraftAppCta } from '../app-cta'
import {
  BAND_LABEL,
  dayLabel,
  fetchFinishedDraft,
  percentileLine,
  pickReturnPct,
  settleLabel,
  signedPct,
} from '../draft-data'
import { ResultActions } from './result-actions'

// Live results move with the 4-hourly price updates; a few minutes is fresh.
export const revalidate = 300

// Green is for gains only; a flat result stays neutral.
function toneClass(pct: number) {
  const r = Math.round(pct * 100)
  return r > 0 ? 'text-gain' : r < 0 ? 'text-loss' : 'text-foreground'
}

function chipClass(pct: number) {
  const r = Math.round(pct * 100)
  return r > 0
    ? 'bg-gain-soft text-gain'
    : r < 0
      ? 'bg-loss-soft text-loss'
      : 'bg-background text-text-2'
}

interface DraftResultPageProps {
  params: Promise<{ id: string }>
}

const getDraft = cache(fetchFinishedDraft)

export async function generateMetadata({
  params,
}: DraftResultPageProps): Promise<Metadata> {
  const { id } = await params
  const draft = await getDraft(id)
  const title = draft
    ? `${signedPct(draft.returnPct)} in the Daily Draft`
    : 'Daily Draft'
  const description = draft
    ? `${percentileLine(draft)}. Five teams, scored on 24 hours of price moves. Can you beat it?`
    : 'Five spins, one team from each. A new draft every day.'
  return {
    title,
    description,
    robots: { index: false, follow: true },
    openGraph: {
      title,
      description,
      url: `https://sportystocks.com/draft/${id}`,
    },
    twitter: { card: 'summary_large_image', title, description },
  }
}

export default async function DraftResultPage({
  params,
}: DraftResultPageProps) {
  const { id } = await params
  const draft = await getDraft(id)
  if (!draft) notFound()
  const tone = toneClass(draft.returnPct)
  const final = draft.status === 'final'

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-10 px-6 py-16 md:py-24">
        <div className="flex flex-col gap-3">
          <p className="font-mono text-xs uppercase tracking-[0.12em] text-text-3">
            Daily Draft · {dayLabel(draft.day)} · {final ? 'Final' : 'Live'}
          </p>
          <h1
            className={`text-6xl font-extrabold tabular-nums tracking-[-0.05em] md:text-8xl ${tone}`}
          >
            {signedPct(draft.returnPct, 2)}
          </h1>
          <p className="text-lg font-semibold">{percentileLine(draft)}</p>
          <p className="text-sm text-text-3">
            {final
              ? `${draft.players} ${draft.players === 1 ? 'draft' : 'drafts'} that day`
              : settleLabel(draft.settlesAt)}
          </p>
        </div>
        <ResultActions result={draft} />
        <ul className="divide-y divide-border rounded-xl bg-surface px-4">
          {draft.picks.map((pick, i) => {
            const pct = pickReturnPct(pick)
            return (
              <li
                key={`${pick.teamId}-${i}`}
                className="flex items-center gap-3 py-3"
              >
                <TeamAvatar
                  ticker={pick.ticker}
                  color={pick.color}
                  secondary={pick.secondary}
                  alt={`${pick.fullName} crest`}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{pick.fullName}</p>
                  <p className="flex flex-wrap items-center gap-1.5 text-sm text-text-3">
                    <span>
                      {pick.band ? BAND_LABEL[pick.band] : ''} ·{' '}
                      {sportName(pick.sport)}
                    </span>
                    <Coins value={pick.pickPrice} />
                    <span aria-hidden="true">→</span>
                    <Coins value={pick.endPrice ?? pick.price} />
                  </p>
                </div>
                <span
                  className={`rounded-md px-2 py-0.5 text-sm font-semibold tabular-nums ${chipClass(pct)}`}
                >
                  {signedPct(pct, 2)}
                </span>
              </li>
            )
          })}
        </ul>
        <DraftAppCta from="result" />
      </main>
      <LandingFooter />
    </>
  )
}

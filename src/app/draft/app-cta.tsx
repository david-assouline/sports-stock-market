'use client'

import { GetAppButtons } from '@/components/marketing/get-app-buttons'

import { trackDraft } from './analytics'

/** "Play daily in the app" with the store badges; counts badge clicks. */
export function DraftAppCta({ from }: { from: 'play' | 'result' }) {
  return (
    <section
      aria-labelledby={`draft-app-${from}`}
      className="flex flex-col gap-2 border-t border-border pt-8"
    >
      <h2
        id={`draft-app-${from}`}
        className="text-2xl font-extrabold tracking-[-0.03em]"
      >
        Play daily in the app
      </h2>
      <p className="max-w-md text-text-2">
        Keep your drafts in one place, then build a portfolio of team shares.
      </p>
      <div
        onClickCapture={(e) => {
          if ((e.target as HTMLElement).closest('a'))
            trackDraft({ name: 'draft_app_click', from })
        }}
      >
        <GetAppButtons className="mt-2" />
      </div>
    </section>
  )
}

'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import { trackDraft } from '../analytics'
import { draftShareMessage, draftUrl, type FinishedDraft } from '../draft-data'
import { isMine } from '../web-storage'

/**
 * Your own result gets a share button; anyone else's gets an invite to play
 * today's draft.
 */
export function ResultActions({
  result,
}: {
  result: Pick<FinishedDraft, 'id' | 'returnPct' | 'status'>
}) {
  const [mine, setMine] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setMine(isMine(result.id)), 0)
    return () => clearTimeout(timer)
  }, [result.id])

  const share = async () => {
    const url = draftUrl(result.id)
    const text = draftShareMessage(result)
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ text, url })
        trackDraft({
          name: 'draft_shared',
          status: result.status,
          method: 'share',
        })
      } catch {
        /* Dismissed. */
      }
      return
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`)
      setCopied(true)
      trackDraft({
        name: 'draft_shared',
        status: result.status,
        method: 'copy',
      })
    } catch {
      /* Clipboard blocked; the address bar still has the link. */
    }
  }

  const button =
    'inline-flex h-12 items-center rounded-lg px-6 font-semibold hover:opacity-90'
  return (
    <div className="flex flex-wrap items-center gap-3">
      {mine ? (
        <>
          <button
            type="button"
            onClick={() => void share()}
            className={`${button} bg-primary text-primary-foreground`}
          >
            {copied ? 'Link copied' : 'Share your draft'}
          </button>
          <p className="text-sm text-text-3">
            A new draft is ready every day at midnight Eastern.
          </p>
        </>
      ) : (
        <Link
          href="/draft"
          className={`${button} bg-primary text-primary-foreground`}
        >
          Play today’s draft
        </Link>
      )}
    </div>
  )
}

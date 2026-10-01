import type { ReactNode } from 'react'

import { GetAppButtons } from '@/components/marketing/get-app-buttons'

/** The single closing call to action on content pages: a heading, one line, the store badges. */
export function PageCta({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <section className="mt-20 border-t border-border pt-12">
      <h2 className="text-2xl font-extrabold tracking-[-0.045em] md:text-3xl">
        {title}
      </h2>
      <p className="mt-3 text-text-2">{children}</p>
      <GetAppButtons className="mt-6" />
    </section>
  )
}

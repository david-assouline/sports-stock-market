import { Suspense } from 'react'
import { TickerBarWrapper } from '@/components/ticker-bar-wrapper'

export default function SignUpLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      <Suspense fallback={<div className="h-10 w-full bg-muted/30" />}>
        <TickerBarWrapper />
      </Suspense>
      {children}
    </>
  )
}

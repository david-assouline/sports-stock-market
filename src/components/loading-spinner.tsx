export function LoadingSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4" role="status">
        {/* Neutral ring: surface track, ink arc */}
        <div className="relative h-12 w-12">
          <div className="absolute inset-0 rounded-full border-4 border-surface"></div>
          <div className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-ink"></div>
        </div>

        <p className="animate-pulse text-sm font-semibold tracking-[-0.02em] text-text-3">
          Sporty Stocks
        </p>
        <span className="sr-only">Loading</span>
      </div>
    </div>
  )
}

export function LoadingSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        {/* Spinner */}
        <div className="relative h-16 w-16">
          {/* Outer ring */}
          <div className="absolute inset-0 rounded-full border-4 border-muted"></div>
          {/* Spinning ring */}
          <div className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-primary"></div>
        </div>

        {/* Loading text with pulse animation */}
        <p className="animate-pulse text-sm font-medium text-muted-foreground">
          Sporty Stocks
        </p>
      </div>
    </div>
  )
}

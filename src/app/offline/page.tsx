'use client'

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4 text-center">
      <div className="mb-8">
        <img
          src="/android-chrome-192x192.png"
          alt="Sporty Stocks"
          className="mx-auto h-24 w-24"
        />
      </div>
      <h1 className="mb-4 text-2xl font-bold text-foreground">
        You&apos;re Offline
      </h1>
      <p className="mb-8 max-w-md text-muted-foreground">
        Sporty Stocks requires an internet connection to show real-time stock
        prices and process trades. Please check your connection and try again.
      </p>
      <button
        onClick={() => window.location.reload()}
        className="rounded-lg bg-primary px-6 py-3 font-medium text-primary-foreground hover:bg-primary/90"
      >
        Try Again
      </button>
    </div>
  )
}

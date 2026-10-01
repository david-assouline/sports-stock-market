import Image from 'next/image'
import Link from 'next/link'

const NAV = [
  { href: '/how-to-play', label: 'How to play' },
  { href: '/teams', label: 'Teams' },
  { href: '/compare', label: 'Compare' },
  { href: '/learn', label: 'Learn' },
]

/** Marketing site header (brand book): logo lockup, quiet nav, one ink CTA. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur pt-[var(--safe-area-top)]">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5"
          aria-label="Sporty Stocks home"
        >
          <Image
            src="/assets/green-logo.svg"
            alt=""
            width={30}
            height={30}
            priority
          />
          <span className="whitespace-nowrap text-lg font-bold tracking-[-0.035em]">
            Sporty Stocks
          </span>
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex h-11 items-center rounded-md px-3 text-sm font-semibold text-text-2 hover:bg-surface hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <a
          href="/app"
          className="inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-lg bg-ink px-4 sm:px-5 text-sm font-semibold text-on-ink hover:opacity-90"
        >
          Get the app
        </a>
      </div>
    </header>
  )
}

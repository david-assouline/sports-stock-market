import { APP_STORE_URL, PLAY_STORE_URL } from '@/lib/config/app-links'
import { cn } from '@/lib/utils'

/**
 * The one call to action on the website: get the app.
 * Store badges in the standard "Download on the App Store" / "GET IT ON Google
 * Play" layout: black with a hairline so they read on the graphite site.
 *
 * Before launch, consider swapping these for the official badge artwork from
 * Apple (developer.apple.com/app-store/marketing/guidelines) and Google
 * (play.google.com/intl/en_us/badges), which their brand rules prefer.
 */
export function GetAppButtons({
  className,
  inverted = false,
}: {
  className?: string
  inverted?: boolean
}) {
  const badge = cn(
    'inline-flex h-14 min-w-[180px] items-center gap-3 rounded-lg bg-black px-4 text-white ring-1 ring-white/25 transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
    inverted && 'ring-white/35'
  )

  return (
    <div className={cn('flex flex-wrap items-center gap-3', className)}>
      <a
        href={APP_STORE_URL}
        className={badge}
        aria-label="Download Sporty Stocks on the App Store"
      >
        <svg
          viewBox="0 0 384 512"
          className="h-7 w-auto shrink-0 fill-current"
          aria-hidden="true"
        >
          <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
        </svg>
        <span className="flex flex-col text-left leading-none">
          <span className="text-[11px] font-medium">Download on the</span>
          <span className="mt-0.5 text-xl font-semibold tracking-[-0.02em]">
            App Store
          </span>
        </span>
      </a>
      <a
        href={PLAY_STORE_URL}
        className={badge}
        aria-label="Get Sporty Stocks on Google Play"
      >
        <svg
          viewBox="0 0 512 512"
          className="h-7 w-auto shrink-0"
          aria-hidden="true"
        >
          <path
            fill="#00D7FE"
            d="M48.6 17.4C40.9 25.6 36.5 38.3 36.5 54.8v402.4c0 16.5 4.4 29.2 12.1 37.4l2 1.9 225.4-225.4v-5.3L50.6 15.4z"
          />
          <path
            fill="#FFCE00"
            d="m351.1 345.2-75.2-75.2v-5.3l75.2-75.2 1.7 1 89 50.6c25.4 14.4 25.4 38 0 52.5l-89 50.6z"
          />
          <path
            fill="#FF3A44"
            d="m352.8 344.2-76.9-76.9L48.6 494.6c8.4 8.9 22.3 10 37.9 1.1z"
          />
          <path
            fill="#00F076"
            d="M352.8 189.5 86.5 38.2c-15.6-8.9-29.5-7.8-37.9 1.1l227.3 227.3z"
          />
        </svg>
        <span className="flex flex-col text-left leading-none">
          <span className="text-[10px] font-semibold uppercase tracking-[0.06em]">
            Get it on
          </span>
          <span className="mt-0.5 text-xl font-semibold tracking-[-0.02em]">
            Google Play
          </span>
        </span>
      </a>
    </div>
  )
}

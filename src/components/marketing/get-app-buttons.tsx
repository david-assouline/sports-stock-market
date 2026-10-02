import Image from 'next/image'
import { APP_STORE_URL, PLAY_STORE_URL } from '@/lib/config/app-links'
import { cn } from '@/lib/utils'

/** Unmodified official store artwork, with clear space around each badge. */
export function GetAppButtons({
  className,
}: {
  className?: string
  inverted?: boolean
}) {
  const link =
    'inline-flex p-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
  return (
    <div className={cn('flex flex-wrap items-center gap-1 -ml-3', className)}>
      {APP_STORE_URL ? (
        <a
          href={APP_STORE_URL}
          className={link}
          aria-label="Download Sporty Stocks on the App Store"
        >
          <Image
            src="/assets/stores/app-store.svg"
            width={156}
            height={52}
            alt="Download on the App Store"
            className="h-12 w-auto"
          />
        </a>
      ) : (
        <span className="inline-flex min-h-18 items-center px-3 text-sm text-text-2">
          iOS · Coming soon
        </span>
      )}
      <a
        href={PLAY_STORE_URL}
        className={link}
        aria-label="Get Sporty Stocks on Google Play"
      >
        <Image
          src="/assets/stores/google-play.svg"
          width={176}
          height={52}
          alt="Get it on Google Play"
          className="h-12 w-auto"
        />
      </a>
    </div>
  )
}

import Image from 'next/image'
import {
  APP_STORE_WEBSITE_URL,
  PLAY_STORE_WEBSITE_URL,
} from '@/lib/config/app-links'
import { cn } from '@/lib/utils'

/**
 * Unmodified official store artwork, with clear space around each badge.
 * data-store feeds the store_click event (src/components/google-analytics.tsx).
 */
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
      <a
        href={APP_STORE_WEBSITE_URL}
        data-store="ios"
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
      <a
        href={PLAY_STORE_WEBSITE_URL}
        data-store="android"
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

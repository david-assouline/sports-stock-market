import { accessibleTeamColor } from '@sporty/brand'

interface TeamAvatarProps {
  ticker: string
  color: string
  logo?: string
  size?: 'sm' | 'md' | 'lg'
  alt?: string
}

/** Team tile: a 12px-radius square in the team's contrast-safe color (brand book). */
export function TeamAvatar({
  ticker,
  color,
  logo,
  size = 'md',
  alt,
}: TeamAvatarProps) {
  const sizeClasses = {
    sm: 'size-8 text-[10px] rounded-[10px]',
    md: 'size-10 text-xs rounded-md',
    lg: 'size-12 text-sm rounded-md',
  }

  return (
    <div
      className={`${sizeClasses[size]} flex shrink-0 items-center justify-center font-extrabold text-white`}
      style={{ backgroundColor: accessibleTeamColor(color) }}
      role="img"
      aria-label={alt || `${ticker} team`}
    >
      {logo || ticker.slice(0, 3)}
    </div>
  )
}

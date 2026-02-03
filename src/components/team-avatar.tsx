interface TeamAvatarProps {
  ticker: string
  color: string
  logo?: string
  size?: 'sm' | 'md' | 'lg'
  alt?: string
}

export function TeamAvatar({
  ticker,
  color,
  logo,
  size = 'md',
  alt,
}: TeamAvatarProps) {
  const sizeClasses = {
    sm: 'w-8 h-8 text-[11px]',
    md: 'w-10 h-10 text-sm',
    lg: 'w-12 h-12 text-base',
  }

  return (
    <div
      className={`${sizeClasses[size]} rounded-full flex items-center justify-center font-bold text-white`}
      style={{ backgroundColor: color }}
      role="img"
      aria-label={alt || `${ticker} team logo`}
    >
      {logo || ticker.slice(0, 3)}
    </div>
  )
}

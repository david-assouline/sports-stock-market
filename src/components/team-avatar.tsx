interface TeamAvatarProps {
  ticker: string
  color: string
  logo?: string
  size?: 'sm' | 'md' | 'lg'
}

export function TeamAvatar({
  ticker,
  color,
  logo,
  size = 'md',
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
    >
      {logo || ticker.slice(0, 3)}
    </div>
  )
}

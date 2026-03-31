import Link from 'next/link'
import { ChevronRight, ChevronDown } from 'lucide-react'
import { TeamAvatar } from '@/components/team-avatar'

interface TeamStockCardProps {
  name: string
  ticker: string
  price: string
  change: string
  changePercent: string
  isPositive: boolean
  isExpanded?: boolean
  logo?: string
  onClick?: () => void
  color: string
  href?: string
}

export function TeamStockCard({
  name,
  ticker,
  color,
  price,
  changePercent,
  isPositive,
  isExpanded,
  logo,
  onClick,
  href,
}: TeamStockCardProps) {
  // Simple sparkline data (mock)
  const sparklinePoints = isPositive
    ? 'M 0 20 L 10 18 L 20 15 L 30 17 L 40 12 L 50 10 L 60 8'
    : 'M 0 8 L 10 10 L 20 12 L 30 10 L 40 15 L 50 18 L 60 20'

  return (
    <div
      className="flex items-center justify-between py-4 px-2 hover:bg-accent/50 cursor-pointer transition-colors group"
      onClick={onClick}
    >
      <div className="flex items-center gap-3 flex-1">
        <TeamAvatar ticker={ticker} color={color} logo={logo} />
        <div className="flex-1">
          {href ? (
            <Link
              href={href}
              className="font-semibold text-base hover:underline underline-offset-2"
              onClick={(e) => e.stopPropagation()}
            >
              {name}
            </Link>
          ) : (
            <h3 className="font-semibold text-base">{name}</h3>
          )}
          <p className="text-sm text-muted-foreground">{ticker}</p>
        </div>
      </div>

      {/* Mini Sparkline */}
      <div className="hidden sm:block w-16 h-8 mx-4">
        <svg
          viewBox="0 0 60 28"
          className="w-full h-full"
          preserveAspectRatio="none"
        >
          <path
            d={sparklinePoints}
            fill="none"
            stroke={
              isPositive ? 'hsl(var(--success))' : 'hsl(var(--destructive))'
            }
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>

      {/* Price & Change */}
      <div className="text-right">
        <p className="font-bold text-base">{price}</p>
        <p
          className={`text-sm font-medium ${isPositive ? 'text-success' : 'text-destructive'}`}
        >
          {changePercent}
        </p>
      </div>

      {isExpanded ? (
        <ChevronDown className="w-5 h-5 text-foreground ml-2 transition-transform" />
      ) : (
        <ChevronRight className="w-5 h-5 text-muted-foreground ml-2 group-hover:text-foreground transition-colors" />
      )}
    </div>
  )
}

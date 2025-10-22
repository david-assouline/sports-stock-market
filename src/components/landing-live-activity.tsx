'use client'

import * as React from 'react'
import { DollarSign, UserPlus, TrendingUp, TrendingDown } from 'lucide-react'

interface Activity {
  type: 'dividend' | 'trade' | 'signup'
  message: string
  timestamp: number
}

const activities: Activity[] = [
  {
    type: 'dividend',
    message: 'WindyCityTrader from Chicago just earned $45 in dividends',
    timestamp: Date.now(),
  },
  {
    type: 'trade',
    message: 'TorontoHustle from Toronto sold 35 shares of Eagles for $3,230',
    timestamp: Date.now(),
  },
  {
    type: 'signup',
    message: 'LAInvestor from Los Angeles joined 30 seconds ago',
    timestamp: Date.now(),
  },
  {
    type: 'dividend',
    message: 'NYCStocks from New York earned $89 from Chiefs win',
    timestamp: Date.now(),
  },
  {
    type: 'trade',
    message: 'MiamiHeat305 from Miami sold 50 shares of 49ers for $4,385',
    timestamp: Date.now(),
  },
  {
    type: 'signup',
    message: 'SeattleSports from Seattle just signed up',
    timestamp: Date.now(),
  },
  {
    type: 'dividend',
    message: 'BostonBull from Boston collected $120 in dividends',
    timestamp: Date.now(),
  },
  {
    type: 'trade',
    message: 'PhoenixRising from Phoenix sold 25 shares of Cowboys for $2,078',
    timestamp: Date.now(),
  },
  {
    type: 'signup',
    message: 'HoustonTrader from Houston just joined',
    timestamp: Date.now(),
  },
  {
    type: 'dividend',
    message: 'DallasPro from Dallas earned $156 from Bills win',
    timestamp: Date.now(),
  },
  {
    type: 'trade',
    message: 'MontrealMarket from Montreal sold 42 shares of Ravens for $3,410',
    timestamp: Date.now(),
  },
  {
    type: 'signup',
    message: 'PhillyFan215 from Philadelphia just signed up',
    timestamp: Date.now(),
  },
  {
    type: 'dividend',
    message: 'SanDiegoStock from San Diego collected $78 in dividends',
    timestamp: Date.now(),
  },
  {
    type: 'trade',
    message: 'DenverBull from Denver sold 60 shares of Lions for $4,764',
    timestamp: Date.now(),
  },
  {
    type: 'signup',
    message: 'AustinTrader512 from Austin joined 45 seconds ago',
    timestamp: Date.now(),
  },
  {
    type: 'dividend',
    message: 'ATLInvestor from Atlanta earned $92 from Packers win',
    timestamp: Date.now(),
  },
  {
    type: 'trade',
    message: 'PDXTrader from Portland sold 30 shares of Bengals for $2,226',
    timestamp: Date.now(),
  },
  {
    type: 'signup',
    message: 'SFBayTrader from San Francisco just signed up',
    timestamp: Date.now(),
  },
]

export function LandingLiveActivity() {
  const [currentIndex, setCurrentIndex] = React.useState(0)
  const [isVisible, setIsVisible] = React.useState(true)

  React.useEffect(() => {
    const interval = setInterval(() => {
      setIsVisible(false)
      setTimeout(() => {
        setCurrentIndex((prev) => (prev + 1) % activities.length)
        setIsVisible(true)
      }, 5000)
    }, 10000)

    return () => clearInterval(interval)
  }, [])

  const currentActivity = activities[currentIndex]

  const getIcon = () => {
    switch (currentActivity?.type) {
      case 'dividend':
        return <TrendingUp className="h-4 w-4 text-white" />
      case 'trade':
        return <TrendingDown className="h-4 w-4 text-white" />
      case 'signup':
        return <UserPlus className="h-4 w-4 text-white" />
      default:
        return <DollarSign className="h-4 w-4 text-white" />
    }
  }

  const getColor = () => {
    switch (currentActivity?.type) {
      case 'dividend':
        return 'bg-green-500/10 text-green-500 border-green-500/20'
      case 'trade':
        return 'bg-red-500/10 text-red-500 border-red-500/20'
      case 'signup':
        return 'bg-purple-500/10 text-purple-500 border-purple-500/20'
      default:
        return 'bg-primary/10 text-primary border-primary/20'
    }
  }

  if (!currentActivity) return null

  return (
    <div className="fixed bottom-6 right-6 z-50 max-w-sm hidden md:block">
      <div
        className={`flex items-center gap-3 rounded-lg border bg-card p-4 shadow-lg transition-all duration-300 ${
          isVisible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
        }`}
      >
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${getColor()}`}
        >
          {getIcon()}
        </div>
        <div className="flex-1">
          <p className="text-sm font-medium leading-tight">
            {currentActivity.message}
          </p>
          <p className="text-xs text-muted-foreground mt-1">Just now</p>
        </div>
      </div>
    </div>
  )
}

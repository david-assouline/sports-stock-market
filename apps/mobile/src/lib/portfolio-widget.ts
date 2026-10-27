import { formatCoinsText, formatPercent } from '@sporty/brand'
import { Platform } from 'react-native'

import PortfolioWidget from '@/widgets/portfolio-widget'

/** Push the latest numbers to the iOS home screen widget. */
export function updatePortfolioWidget(input: {
  total: number
  dayChangePct: number
  streak: number
  giftReady: boolean
}) {
  if (Platform.OS !== 'ios') return
  try {
    PortfolioWidget.updateSnapshot({
      value: formatCoinsText(input.total),
      change: formatPercent(input.dayChangePct),
      up: input.dayChangePct >= 0,
      streak: input.streak,
      giftReady: input.giftReady,
    })
  } catch {
    /* The widget is optional; never break Home over it. */
  }
}

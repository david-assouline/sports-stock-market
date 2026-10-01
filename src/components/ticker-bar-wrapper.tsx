import { getTeamsWithPricing } from '@/lib/services/market-data'
import { TickerBar } from '@/components/ticker-bar'

export async function TickerBarWrapper() {
  const teams = await getTeamsWithPricing()

  return <TickerBar teams={teams} />
}

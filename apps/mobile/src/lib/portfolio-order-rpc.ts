import { useAuth } from '@/lib/auth'
import { parsePortfolioOrder, type PortfolioOrder } from '@/lib/portfolio-order'
import { unwrap, useQuery } from '@/lib/queries'
import { supabase } from '@/lib/supabase'
import { TradeFailure } from '@/lib/trade-state'

export type OrderSource =
  { kind: 'copy'; userId: string; username: string } | { kind: 'starter' }

const UNKNOWN =
  'We could not confirm this order. Check Activity before placing another one.'

function rpc(source: OrderSource, budget: number, preview: boolean) {
  return source.kind === 'copy'
    ? supabase.rpc('copy_portfolio', {
        p_source_user: source.userId,
        p_budget: budget,
        p_preview: preview,
      })
    : supabase.rpc('starter_portfolio', {
        p_budget: budget,
        p_preview: preview,
      })
}

/** Reads the plan only. Nothing is bought, so a failure is just a read error. */
export async function previewPortfolioOrder(
  source: OrderSource,
  budget: number
): Promise<PortfolioOrder> {
  const { data, error } = await rpc(source, budget, true)
  if (error)
    throw new Error(
      error.code === 'P0001'
        ? error.message
        : 'Could not load the preview. Check your connection and retry.'
    )
  return parsePortfolioOrder(data)
}

/**
 * Places every buy in one server transaction. Only an explicit P0001 rejection
 * proves nothing was bought; anything else is an unknown outcome.
 */
export async function placePortfolioOrder(
  source: OrderSource,
  budget: number
): Promise<PortfolioOrder> {
  let response: Awaited<ReturnType<typeof rpc>>
  try {
    response = await rpc(source, budget, false)
  } catch {
    throw new TradeFailure(UNKNOWN, true)
  }
  const { data, error } = response
  if (error) {
    if (error.code === 'P0001') throw new TradeFailure(error.message, false)
    throw new TradeFailure(UNKNOWN, true)
  }
  try {
    return parsePortfolioOrder(data)
  } catch {
    // The server answered without an error but we can't read what it did.
    throw new TradeFailure(UNKNOWN, true)
  }
}

/** False for yourself, house accounts and blocked players. */
export function useCanCopyPortfolio(userId: string | undefined) {
  const { session } = useAuth()
  return useQuery(
    `can-copy:${userId}`,
    async () =>
      (await unwrap(
        supabase.rpc('can_copy_portfolio', { p_source_user: userId ?? '' })
      )) === true,
    !!session && !!userId
  )
}

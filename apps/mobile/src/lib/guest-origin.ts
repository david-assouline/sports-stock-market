import AsyncStorage from '@react-native-async-storage/async-storage'

import { accountOrigin, type AccountOrigin } from '@/lib/analytics-events'

/**
 * When this install was first used as a guest (signed out, past the sign-in
 * screens). Compared with the account's created_at, it tells a first trade by
 * someone who looked around first from a straight sign-up.
 */
const KEY = 'sporty.guest-seen-at.v1'

let marked = false

/** Records the first guest visit on this install. Later calls do nothing. */
export async function markGuestSeen(now = new Date()): Promise<void> {
  if (marked) return
  marked = true
  try {
    if (!(await AsyncStorage.getItem(KEY)))
      await AsyncStorage.setItem(KEY, now.toISOString())
  } catch {
    marked = false
  }
}

export async function getAccountOrigin(
  accountCreatedAt: string | undefined
): Promise<AccountOrigin> {
  let seen: string | null = null
  try {
    seen = await AsyncStorage.getItem(KEY)
  } catch {
    /* No record reads as a direct sign-up. */
  }
  return accountOrigin(seen, accountCreatedAt)
}

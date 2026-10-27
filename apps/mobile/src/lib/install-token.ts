import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Crypto from 'expo-crypto'

/**
 * A random ID for this install, kept on the device. Guests use it to hold a
 * gift and play the Daily Draft without an account; after sign-up the
 * server moves what it holds to the account.
 *
 * Installs from before 2026-10-27 kept their token inside the guest gift
 * record, so that one is adopted first and an unclaimed gift still matches.
 */
const KEY = 'sporty.install-token.v1'
const LEGACY_GIFT_KEY = 'sporty.guest-gift.v1'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

let pending: Promise<string> | undefined

export function isInstallToken(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value)
}

async function load(): Promise<string> {
  try {
    const stored = await AsyncStorage.getItem(KEY)
    if (isInstallToken(stored)) return stored
  } catch {
    /* Fall through to the legacy record or a new token. */
  }
  let token: string | null = null
  try {
    const raw = await AsyncStorage.getItem(LEGACY_GIFT_KEY)
    const legacy = raw ? (JSON.parse(raw) as { token?: unknown }) : null
    if (isInstallToken(legacy?.token)) token = legacy.token
  } catch {
    /* A broken legacy record just means a new token. */
  }
  token ??= Crypto.randomUUID()
  try {
    await AsyncStorage.setItem(KEY, token)
  } catch {
    /* Memory keeps it for this session. */
  }
  return token
}

/** This install's token, created on first use. */
export function getInstallToken(): Promise<string> {
  pending ??= load()
  return pending
}

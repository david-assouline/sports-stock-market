import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  decodeDestination,
  safeDestination,
  type Destination,
} from './pending-destination'
const KEY = 'sporty.pending-return.v1'
let memory: string | null = null
// Serialize writes and consumption so a slow write cannot replay a consumed intent.
let queue: Promise<unknown> = Promise.resolve()
export function savePendingReturn(value: unknown): Promise<void> {
  const destination = safeDestination(value)
  memory = destination ? JSON.stringify({ at: Date.now(), destination }) : null
  const raw = memory
  const task = queue.then(async () => {
    try {
      if (raw) await AsyncStorage.setItem(KEY, raw)
      else await AsyncStorage.removeItem(KEY)
    } catch {
      /* In-memory navigation still works. */
    }
  })
  queue = task
  return task
}
export function clearPendingReturn(): Promise<void> {
  return savePendingReturn(null)
}
export function takePendingReturn(): Promise<Destination | null> {
  const task = queue.then(async () => {
    let raw = memory
    try {
      raw ??= await AsyncStorage.getItem(KEY)
    } catch {
      /* Use memory. */
    }
    memory = null
    try {
      await AsyncStorage.removeItem(KEY)
    } catch {
      /* Best effort; intent expires. */
    }
    return decodeDestination(raw)
  })
  queue = task
  return task
}

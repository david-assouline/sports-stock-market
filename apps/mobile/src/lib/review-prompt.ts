import AsyncStorage from '@react-native-async-storage/async-storage'
import * as StoreReview from 'expo-store-review'

const ASKED_KEY = 'sporty.review-asked.v1'
const ASK_AGAIN_MS = 120 * 86_400_000
/** Only players who have come back a few days ask to be rated. */
const MIN_ACTIVE_DAYS = 3

/**
 * The system rating prompt, at a happy moment only (a profitable sale, a
 * 7-day streak). Apple shows it at most three times a year, so we spend it
 * at most once every 120 days and never on a first visit.
 */
export async function askForReviewAtHighPoint(activeDays: number) {
  try {
    if (activeDays < MIN_ACTIVE_DAYS) return
    const last = Number(await AsyncStorage.getItem(ASKED_KEY))
    if (Number.isFinite(last) && Date.now() - last < ASK_AGAIN_MS) return
    if (!(await StoreReview.hasAction())) return
    await AsyncStorage.setItem(ASKED_KEY, String(Date.now()))
    await StoreReview.requestReview()
  } catch {
    /* Never let a rating prompt get in the way. */
  }
}

import AsyncStorage from '@react-native-async-storage/async-storage'
import Constants from 'expo-constants'
import * as Device from 'expo-device'
import * as Notifications from 'expo-notifications'
import { router, type Href } from 'expo-router'
import { useEffect } from 'react'
import { AppState, Platform } from 'react-native'

import { supabase } from '@/lib/supabase'

// Pushes that arrive while the app is open show as a banner, quietly.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
})

const PATHS = new Set(['/', '/ranks', '/activity?kind=seasons'])

/** Only routes we send ourselves: Home, Ranks, season results or a team page. */
function safePath(value: unknown): Href | null {
  if (typeof value !== 'string') return null
  if (PATHS.has(value)) return value as Href
  return /^\/team\/[0-9a-f-]{36}$/i.test(value) ? (value as Href) : null
}

async function ensureAndroidChannel() {
  if (Platform.OS !== 'android') return
  await Notifications.setNotificationChannelAsync('default', {
    name: 'Game updates',
    importance: Notifications.AndroidImportance.DEFAULT,
  })
}

/** Registers this device's token with the server; quiet on any failure. */
async function registerToken() {
  if (!Device.isDevice) return
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as
    string | undefined
  const { data: token } = await Notifications.getExpoPushTokenAsync({
    projectId,
  })
  await supabase.rpc('register_push_token', {
    p_token: token,
    p_platform: Platform.OS === 'ios' ? 'ios' : 'android',
  })
}

function granted(settings: Notifications.NotificationPermissionsStatus) {
  const ios = settings.ios?.status
  return (
    settings.granted ||
    ios === Notifications.IosAuthorizationStatus.AUTHORIZED ||
    ios === Notifications.IosAuthorizationStatus.PROVISIONAL ||
    ios === Notifications.IosAuthorizationStatus.EPHEMERAL
  )
}

/**
 * For a signed-in player: on iOS ask for provisional delivery (no prompt;
 * pushes land quietly in Notification Center), then register the token on
 * every launch and return to the app. The token's last-seen time is the
 * server's "app opened" signal. Taps open the screen the push points at.
 */
export function usePushNotifications(signedIn: boolean) {
  useEffect(() => {
    if (!signedIn) return
    let active = true
    const sync = async () => {
      try {
        await ensureAndroidChannel()
        let settings = await Notifications.getPermissionsAsync()
        if (
          !granted(settings) &&
          Platform.OS === 'ios' &&
          settings.ios?.status ===
            Notifications.IosAuthorizationStatus.NOT_DETERMINED
        )
          settings = await Notifications.requestPermissionsAsync({
            ios: {
              allowAlert: true,
              allowBadge: true,
              allowSound: true,
              allowProvisional: true,
            },
          })
        if (active && granted(settings)) await registerToken()
      } catch {
        /* Push is a bonus; never block the app on it. */
      }
    }
    void sync()
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync()
    })
    const taps = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        if (
          response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER
        )
          return
        const data = response.notification.request.content.data as
          Record<string, unknown> | undefined
        if (typeof data?.pushId === 'string')
          void supabase.rpc('mark_push_opened', { p_push_id: data.pushId })
        const path = safePath(data?.path)
        if (path) router.push(path)
      }
    )
    return () => {
      active = false
      appState.remove()
      taps.remove()
    }
  }, [signedIn])
}

/**
 * The real prompt, asked once the player has seen why it's worth it (after
 * their first gift). Upgrades iOS provisional delivery to banners; on Android
 * 13+ this is the first and only prompt.
 */
const ASKED_KEY = 'sporty.push-asked.v1'
const ASK_AGAIN_MS = 30 * 86_400_000

export async function askForPushPermission() {
  try {
    const last = Number(await AsyncStorage.getItem(ASKED_KEY))
    if (Number.isFinite(last) && Date.now() - last < ASK_AGAIN_MS) return
    const settings = await Notifications.getPermissionsAsync()
    const ios = settings.ios?.status
    const canAsk =
      Platform.OS === 'ios'
        ? ios === Notifications.IosAuthorizationStatus.PROVISIONAL ||
          ios === Notifications.IosAuthorizationStatus.NOT_DETERMINED
        : !settings.granted && settings.canAskAgain
    if (!canAsk) return
    await AsyncStorage.setItem(ASKED_KEY, String(Date.now()))
    await ensureAndroidChannel()
    const next = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: true, allowSound: true },
    })
    if (granted(next)) await registerToken()
  } catch {
    /* Ignore; we'll ask another day. */
  }
}

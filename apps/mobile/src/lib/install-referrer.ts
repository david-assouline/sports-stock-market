import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Application from 'expo-application'
import { Platform } from 'react-native'

import { supabase } from '@/lib/supabase'

/**
 * Sends this install's Play Store referrer (for example
 * `utm_source=sportystocks.com&utm_medium=website`) to the signed-in account,
 * once per account on this install. The server keeps the first one it gets.
 * iOS has no install referrer; App Store campaigns report in App Store Connect.
 */
const KEY = 'sporty.install-referrer-sent.v1'

let running = false

export async function reportInstallReferrer(userId: string): Promise<void> {
  if (Platform.OS !== 'android' || running) return
  running = true
  try {
    if ((await AsyncStorage.getItem(KEY)) === userId) return
    const referrer = await Application.getInstallReferrerAsync()
    const { error } = await supabase.rpc('record_install_referrer', {
      p_referrer: referrer,
    })
    if (!error) await AsyncStorage.setItem(KEY, userId)
  } catch {
    // No referrer service (sideloaded, emulator without Play): try next launch.
  } finally {
    running = false
  }
}

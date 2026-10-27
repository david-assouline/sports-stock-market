import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
} from 'expo-audio'
import { useEffect, useState } from 'react'

const SOUND_KEY = 'sporty.sounds.v1'
const TICK_GAP_MS = 45

const SOURCES = {
  tick: require('../../assets/sounds/tick.wav'),
  land: [
    require('../../assets/sounds/land-0.wav'),
    require('../../assets/sounds/land-1.wav'),
    require('../../assets/sounds/land-2.wav'),
    require('../../assets/sounds/land-3.wav'),
    require('../../assets/sounds/land-4.wav'),
  ],
}

let enabled = true
let ready: Promise<void> | null = null
const players: { tick?: AudioPlayer; land: (AudioPlayer | undefined)[] } = {
  land: [],
}
let lastTick = 0

/**
 * UI sounds respect the ring/silent switch (expo-audio plays through it by
 * default) and mix with whatever else is playing.
 */
function prepare() {
  ready ??= (async () => {
    enabled = (await AsyncStorage.getItem(SOUND_KEY)) !== 'off'
    await setAudioModeAsync({
      playsInSilentMode: false,
      interruptionMode: 'mixWithOthers',
    })
  })().catch(() => {})
  return ready
}

function play(player: AudioPlayer) {
  void player
    .seekTo(0)
    .then(() => player.play())
    .catch(() => {})
}

/** One soft tick per reel slot, throttled so the fast start isn't a buzz. */
export function playTick() {
  if (!enabled) return
  const now = Date.now()
  if (now - lastTick < TICK_GAP_MS) return
  lastTick = now
  players.tick ??= createAudioPlayer(SOURCES.tick)
  players.tick.volume = 0.5
  play(players.tick)
}

/** The landing sting for a rarity level, 0 (Common) to 4 (Legendary). */
export function playLanding(level: number) {
  if (!enabled) return
  const i = Math.max(0, Math.min(4, Math.round(level)))
  players.land[i] ??= createAudioPlayer(SOURCES.land[i])
  play(players.land[i]!)
}

/** Load the preference and audio mode once, before the first spin. */
export function useReelSound() {
  useEffect(() => {
    void prepare()
  }, [])
}

/** The Profile switch for reel sounds. */
export function useSoundSetting() {
  const [on, setOn] = useState(enabled)
  useEffect(() => {
    let active = true
    void prepare().then(() => {
      if (active) setOn(enabled)
    })
    return () => {
      active = false
    }
  }, [])
  const toggle = (next: boolean) => {
    enabled = next
    setOn(next)
    void AsyncStorage.setItem(SOUND_KEY, next ? 'on' : 'off').catch(() => {})
  }
  return [on, toggle] as const
}

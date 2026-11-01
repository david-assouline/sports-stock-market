import { clearPendingReturn } from './pending-return-storage'
import type { Session } from '@supabase/supabase-js'
import * as AppleAuthentication from 'expo-apple-authentication'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Crypto from 'expo-crypto'
import * as Linking from 'expo-linking'
import * as WebBrowser from 'expo-web-browser'
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useCallback,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import { supabase } from '@/lib/supabase'
import { trackEvent } from '@/lib/analytics'
import {
  fetchAccountProfile,
  emailSchema,
  passwordSchema,
  validatedValue,
  type AccountProfile,
} from '@/lib/account'
import { createAuthLinkCompleter } from '@/lib/auth-callback'

const RECOVERY_KEY = 'sporty.recoveryUser'

interface AuthValue {
  session: Session | null
  /** True until the stored session has been read on launch. */
  loading: boolean
  recovering: boolean
  profile: AccountProfile | null
  profileError: string | null
  refreshProfile: () => Promise<void>
  acceptProfile: (profile: AccountProfile) => void
  beginRecovery: (userId: string) => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [recovering, setRecovering] = useState(false)
  const [profileResult, setProfileResult] = useState<{
    userId: string
    data: AccountProfile | null
    error: string | null
  } | null>(null)
  const uid = session?.user.id
  const latestUser = useRef<string | undefined>(undefined)
  const profileSequence = useRef(0)
  const beginRecovery = useCallback(async (userId: string) => {
    setRecovering(true)
    try {
      await AsyncStorage.setItem(RECOVERY_KEY, userId)
    } catch {
      // Do not leave a recovered session persisted without its navigation gate.
      await supabase.auth.signOut({ scope: 'local' })
      throw new Error(
        'Could not save this recovery session. Request a new link.'
      )
    }
  }, [])
  const refreshProfile = useCallback(async () => {
    if (!uid) return
    const seq = ++profileSequence.current
    try {
      const data = await fetchAccountProfile()
      if (seq === profileSequence.current && latestUser.current === uid)
        setProfileResult({ userId: uid, data, error: null })
    } catch (error) {
      if (seq === profileSequence.current && latestUser.current === uid)
        setProfileResult({
          userId: uid,
          data: null,
          error:
            error instanceof Error
              ? error.message
              : 'Could not load your profile.',
        })
    }
  }, [uid])

  const acceptProfile = useCallback(
    (data: AccountProfile) => {
      if (data.id !== uid) return
      ++profileSequence.current
      setProfileResult({ userId: data.id, data, error: null })
    },
    [uid]
  )

  useEffect(() => {
    latestUser.current = uid
    let active = true
    void Promise.resolve().then(() => {
      if (active) return refreshProfile()
    })
    return () => {
      active = false
      latestUser.current = undefined
    }
  }, [uid, refreshProfile])

  useEffect(() => {
    let active = true
    let changed = false
    let latestSession: Session | null = null
    let recoveryEvent = false
    Promise.all([
      supabase.auth.getSession(),
      AsyncStorage.getItem(RECOVERY_KEY),
    ])
      .then(([{ data }, recoveryUser]) => {
        if (!active) return
        const restored = changed ? latestSession : data.session
        setSession(restored)
        setRecovering(
          recoveryEvent || (!!restored && recoveryUser === restored.user.id)
        )
      })
      .catch(() => {
        if (active) {
          setSession(null)
          setRecovering(false)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'INITIAL_SESSION') return
      changed = true
      latestSession = next
      if (event === 'PASSWORD_RECOVERY') recoveryEvent = true
      if (event === 'SIGNED_OUT') recoveryEvent = false
      setSession(next)
      if (event === 'PASSWORD_RECOVERY' && next)
        void beginRecovery(next.user.id).catch(() => {
          /* Keep this session gated in memory if persistence fails. */
        })
      else if (event === 'SIGNED_OUT') {
        authLinks.clear()
        setRecovering(false)
        void AsyncStorage.removeItem(RECOVERY_KEY).catch(() => {})
      }
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [beginRecovery])

  const profile =
    profileResult && profileResult.userId === uid ? profileResult.data : null
  const profileError =
    profileResult && profileResult.userId === uid ? profileResult.error : null
  const value = useMemo(
    () => ({
      session,
      loading,
      recovering,
      profile,
      profileError,
      refreshProfile,
      acceptProfile,
      beginRecovery,
    }),
    [
      session,
      loading,
      recovering,
      profile,
      profileError,
      refreshProfile,
      acceptProfile,
      beginRecovery,
    ]
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('AuthProvider is required')
  return value
}

export async function signInWithEmail(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({
    email: validatedValue(emailSchema, email.trim()),
    password,
  })
  if (error) throw error
  void trackEvent({ name: 'login', method: 'email' })
}

export async function signUpWithEmail(email: string, password: string) {
  const { data, error } = await supabase.auth.signUp({
    email: validatedValue(emailSchema, email.trim()),
    password: validatedValue(passwordSchema, password),
    options: { emailRedirectTo: Linking.createURL('auth/callback') },
  })
  if (error) throw error
  return { needsConfirmation: !data.session }
}

/**
 * Native Sign in with Apple → Supabase id-token exchange.
 * Needs the Apple provider enabled in Supabase with this app's bundle id as a
 * client id, and a development build (not Expo Go) to carry the entitlement.
 */
export async function signInWithApple() {
  const nonce = Crypto.randomUUID()
  const hashedNonce = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    nonce
  )
  const credential = await AppleAuthentication.signInAsync({
    nonce: hashedNonce,
    requestedScopes: [
      AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      AppleAuthentication.AppleAuthenticationScope.EMAIL,
    ],
  })
  if (!credential.identityToken)
    throw new Error('Apple did not return an identity token.')
  const { error } = await supabase.auth.signInWithIdToken({
    provider: 'apple',
    token: credential.identityToken,
    nonce,
  })
  if (error) throw error
  void trackEvent({ name: 'login', method: 'apple' })
}

/**
 * Google via Supabase OAuth in an auth session (PKCE). The redirect URL
 * (sportystocks://auth/callback) must be in Supabase → Auth → URL configuration.
 */
export async function signInWithGoogle() {
  const redirectTo = Linking.createURL('auth/callback')
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  })
  if (error) throw error
  if (!data.url) throw new Error('Could not start Google sign-in.')

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo)
  if (result.type !== 'success') return false

  await completeAuthLink(result.url)
  if ((await supabase.auth.getSession()).data.session) {
    void trackEvent({ name: 'login', method: 'google' })
    return true
  }
  throw new Error('Google sign-in did not create a session.')
}

// An email account signing in through a link (not a password reset) has just
// confirmed its address: the step between sign-up and onboarding.
const authLinks = createAuthLinkCompleter(supabase.auth, (result) => {
  if (!result.recovery && result.session.user.app_metadata.provider === 'email')
    void trackEvent({
      name: 'auth_result',
      method: 'email',
      outcome: 'confirmed',
    })
})
export const completeAuthLink = authLinks.complete

export async function requestPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(
    validatedValue(emailSchema, email.trim()),
    { redirectTo: Linking.createURL('auth/callback') }
  )
  if (error) throw error
}
export async function resendConfirmation(email: string) {
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: validatedValue(emailSchema, email.trim()),
    options: { emailRedirectTo: Linking.createURL('auth/callback') },
  })
  if (error) throw error
}
/**
 * Saves the new password. The recovery session stays open (and gated to the
 * reset screen) so the screen can confirm; the caller signs out afterwards.
 */
export async function updateRecoveredPassword(password: string) {
  const { error } = await supabase.auth.updateUser({
    password: validatedValue(passwordSchema, password),
  })
  if (error) throw error
}

export async function signOut() {
  await clearPendingReturn()
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'https://sportystocks.com'

/**
 * Permanently deletes the signed-in account and its data (App Store 5.1.1(v)).
 * Runs on the website's /api/account/delete, which holds the service role.
 */
export async function deleteAccount() {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token)
    throw new Error('You are signed out. Sign in again to delete your account.')

  const res = await fetch(`${API_URL}/api/account/delete`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as {
      error?: string
    } | null
    throw new Error(
      body?.error ??
        'Could not delete your account. Email support@sportystocks.com.'
    )
  }
  await supabase.auth.signOut({ scope: 'local' })
}

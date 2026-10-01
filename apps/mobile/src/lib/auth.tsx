import type { Session } from '@supabase/supabase-js'
import * as AppleAuthentication from 'expo-apple-authentication'
import * as Linking from 'expo-linking'
import * as WebBrowser from 'expo-web-browser'
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import { supabase } from '@/lib/supabase'

interface AuthValue {
  session: Session | null
  /** True until the stored session has been read on launch. */
  loading: boolean
}

const AuthContext = createContext<AuthValue>({ session: null, loading: true })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, next) =>
      setSession(next)
    )
    return () => data.subscription.unsubscribe()
  }, [])

  const value = useMemo(() => ({ session, loading }), [session, loading])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  return useContext(AuthContext)
}

export async function signInWithEmail(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  })
  if (error) throw error
}

export async function signUpWithEmail(email: string, password: string) {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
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
  const credential = await AppleAuthentication.signInAsync({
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
  })
  if (error) throw error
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
  if (result.type !== 'success') return

  const code = new URL(result.url).searchParams.get('code')
  if (!code) throw new Error('Google sign-in was cancelled.')
  const { error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(code)
  if (exchangeError) throw exchangeError
}

export async function signOut() {
  await supabase.auth.signOut()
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

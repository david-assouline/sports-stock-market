/** Callback exits must target an accessible screen, not a protected root URL. */
export function authDestination({
  signedIn,
  recovering,
  onboarded,
}: {
  signedIn: boolean
  recovering: boolean
  onboarded: boolean | null
}) {
  if (!signedIn) return '/sign-in' as const
  if (recovering) return '/reset-password' as const
  if (onboarded === null) return '/account-loading' as const
  if (!onboarded) return '/onboarding' as const
  return '/(tabs)' as const
}

/** Wait for the auth provider to observe the session established by the link. */
export function completedAuthDestination({
  completedUserId,
  sessionUserId,
  recovery,
  recovering,
  onboarded,
}: {
  completedUserId: string
  sessionUserId: string | undefined
  recovery: boolean
  recovering: boolean
  onboarded: boolean | null
}) {
  if (completedUserId !== sessionUserId || (recovery && !recovering))
    return null
  return authDestination({ signedIn: true, recovering, onboarded })
}

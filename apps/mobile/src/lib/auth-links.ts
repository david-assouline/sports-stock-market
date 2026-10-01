export type AuthLink =
  | { kind: 'code'; code: string; flowId?: string }
  | { kind: 'otp'; tokenHash: string; type: 'email' | 'signup' | 'recovery' }
  | {
      kind: 'tokens'
      accessToken: string
      refreshToken: string
      recovery: boolean
    }

/** Parse only our auth callback. Never log this URL: it can contain credentials. */
export function parseAuthLink(raw: string): AuthLink {
  const url = new URL(raw)
  const path =
    url.protocol === 'sportystocks:'
      ? `${url.hostname}${url.pathname}`
      : url.pathname.split('/--/').pop()?.replace(/^\//, '')
  if (
    !['sportystocks:', 'exp:', 'exps:'].includes(url.protocol) ||
    path !== 'auth/callback'
  ) {
    throw new Error('This is not a Sporty Stocks sign-in link.')
  }
  const params = new URLSearchParams(url.search)
  new URLSearchParams(url.hash.slice(1)).forEach((value, key) =>
    params.set(key, value)
  )
  if (params.has('error') || params.has('error_code')) {
    if (params.get('error_code') === 'otp_expired') {
      throw new Error(
        'This link was already used or has expired. If you confirmed your email, sign in. Otherwise request a new link.'
      )
    }
    throw new Error(
      'This link was declined or is unavailable. Return to sign in and try again.'
    )
  }
  const code = params.get('code')
  if (code)
    return {
      kind: 'code',
      code,
      ...(params.get('sb_flow_id')
        ? { flowId: params.get('sb_flow_id')! }
        : {}),
    }
  const tokenHash = params.get('token_hash')
  const type = params.get('type')
  if (
    tokenHash &&
    (type === 'email' || type === 'signup' || type === 'recovery')
  )
    return { kind: 'otp', tokenHash, type }
  const accessToken = params.get('access_token')
  const refreshToken = params.get('refresh_token')
  if (accessToken && refreshToken)
    return {
      kind: 'tokens',
      accessToken,
      refreshToken,
      recovery: type === 'recovery',
    }
  throw new Error('This link is incomplete. Request a new one.')
}

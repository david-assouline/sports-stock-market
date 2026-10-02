/** Only exact invite paths may become pending referral codes. */
export function parseInviteLink(raw: string): string | null {
  try {
    const url = new URL(raw)
    let path: string
    if (url.protocol === 'sportystocks:') {
      path = url.hostname ? `/${url.hostname}${url.pathname}` : url.pathname
    } else if (
      url.protocol === 'https:' &&
      ['www.sportystocks.com', 'sportystocks.com'].includes(url.hostname)
    ) {
      path = url.pathname
    } else if (['exp:', 'exps:'].includes(url.protocol)) {
      const marker = url.pathname.indexOf('/--/')
      if (marker === -1) return null
      path = url.pathname.slice(marker + 3)
    } else {
      return null
    }
    const match = path.match(
      /^\/i\/([ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6})\/?$/i
    )
    return match?.[1]?.toUpperCase() ?? null
  } catch {
    return null
  }
}

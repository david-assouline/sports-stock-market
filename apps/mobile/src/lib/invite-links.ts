const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

/** The path of a Sporty Stocks link ("/i/ABC234"), or null for any other URL. */
function linkPath(raw: string): string | null {
  try {
    const url = new URL(raw)
    if (url.protocol === 'sportystocks:')
      return url.hostname ? `/${url.hostname}${url.pathname}` : url.pathname
    if (
      url.protocol === 'https:' &&
      ['www.sportystocks.com', 'sportystocks.com'].includes(url.hostname)
    )
      return url.pathname
    if (['exp:', 'exps:'].includes(url.protocol)) {
      const marker = url.pathname.indexOf('/--/')
      return marker === -1 ? null : url.pathname.slice(marker + 3)
    }
    return null
  } catch {
    return null
  }
}

function codeAt(raw: string, length: number): string | null {
  const path = linkPath(raw)
  const match = path?.match(
    new RegExp(`^\\/i\\/([${CODE_CHARS}]{${length}})\\/?$`, 'i')
  )
  return match?.[1]?.toUpperCase() ?? null
}

/** Only exact invite paths may become pending referral codes (6 characters). */
export function parseInviteLink(raw: string): string | null {
  return codeAt(raw, 6)
}

/** A group invite: the same /i/ path with an 8-character group code. */
export function parseGroupLink(raw: string): string | null {
  return codeAt(raw, 8)
}

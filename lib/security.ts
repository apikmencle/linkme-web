import { createHash } from 'node:crypto'

// Hanya untuk server
export function clientIp(req: Request) {
  return req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local'
}

export function rateKey(prefix: string, req: Request) {
  const salt = process.env.IP_HASH_SALT
  if (!salt) throw new Error('IP_HASH_SALT belum diisi')
  return prefix + ':' + createHash('sha256').update(salt + clientIp(req)).digest('hex')
}

export async function verifyHuman(token: unknown, req: Request) {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret || typeof token !== 'string' || !token) return false
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret, response: token, remoteip: clientIp(req) }),
    })
    const data = await res.json()
    return data.success === true
  } catch {
    return false
  }
}

// 'safe' | 'danger' | 'unknown' (unknown = pemeriksaan gagal, link ditolak)
export async function checkUrl(url: string) {
  const key = process.env.SAFE_BROWSING_API_KEY
  if (!key) return 'unknown'
  try {
    const res = await fetch(
      `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          client: { clientId: 'pixyurl', clientVersion: '1.0' },
          threatInfo: {
            threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE'],
            platformTypes: ['ANY_PLATFORM'],
            threatEntryTypes: ['URL'],
            threatEntries: [{ url }],
          },
        }),
      },
    )
    if (!res.ok) {
      console.error('Safe Browsing gagal', res.status)
      return 'unknown'
    }
    const data = await res.json()
    return data.matches?.length ? 'danger' : 'safe'
  } catch {
    return 'unknown'
  }
}

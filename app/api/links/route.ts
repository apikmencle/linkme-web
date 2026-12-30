import { randomInt } from 'node:crypto'
import { db } from '../../../lib/db'
import { checkUrl, rateKey, verifyHuman } from '../../../lib/security'

const CHARS = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const GUEST_LIMIT = 5
const GUEST_DAYS = 30

const fail = (error: string, status: number) => Response.json({ error }, { status })

const makeCode = () =>
  Array.from({ length: 7 }, () => CHARS[randomInt(CHARS.length)]).join('')

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const raw = typeof body?.url === 'string' ? body.url.trim() : ''

  let target: URL
  try {
    target = new URL(raw)
  } catch {
    return fail('URL tidak valid', 400)
  }
  if (!['http:', 'https:'].includes(target.protocol)) {
    return fail('Hanya link http atau https', 400)
  }
  if (target.username || target.password || target.href.length > 2048) {
    return fail('URL tidak diizinkan', 400)
  }
  const host = req.headers.get('host') ?? ''
  if (target.host === host) return fail('Tidak bisa memendekkan link LinkMe', 400)

  if (!(await verifyHuman(body?.token, req))) {
    return fail('Verifikasi anti-bot gagal, coba lagi', 403)
  }

  const supabase = db()
  const limit = await supabase.rpc('hit_rate_limit', {
    p_key: rateKey('create', req),
    p_limit: GUEST_LIMIT,
  })
  if (limit.error) return fail('Database bermasalah', 500)
  if (!limit.data) return fail('Batas harian tamu sudah habis', 429)

  const verdict = await checkUrl(target.href)
  if (verdict === 'danger') return fail('Link ini terdeteksi berbahaya', 422)
  if (verdict === 'unknown') return fail('Pemeriksaan keamanan gagal, coba lagi nanti', 503)

  const expiresAt = new Date(Date.now() + GUEST_DAYS * 86400000).toISOString()

  for (let i = 0; i < 3; i++) {
    const code = makeCode()
    const { error } = await supabase
      .from('links')
      .insert({ code, target_url: target.href, expires_at: expiresAt })
    if (!error) {
      const proto = req.headers.get('x-forwarded-proto') ?? 'http'
      return Response.json(
        { code, shortUrl: `${proto}://${host}/${code}`, expiresAt },
        { status: 201 },
      )
    }
    if (error.code !== '23505') break // 23505 = kode kembar, coba lagi
  }
  return fail('Gagal membuat link', 500)
}

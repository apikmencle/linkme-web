import { randomInt } from 'node:crypto'
import { db } from '../../../lib/db'
import { checkUrl, rateKey, verifyHuman } from '../../../lib/security'
import { currentUser } from '../../../lib/server-user'
import { parseTarget } from '../../../lib/target'

const CHARS = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const RESERVED = ['api', 'report', 'dashboard', 'login', 'admin', 'privacy', 'terms', 'auth']

const fail = (error: string, status: number) => Response.json({ error }, { status })

const makeCode = () =>
  Array.from({ length: 7 }, () => CHARS[randomInt(CHARS.length)]).join('')

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const host = req.headers.get('host') ?? ''
  const target = parseTarget(body?.url, host)
  if (!target.href) return fail(target.error!, 400)

  const user = await currentUser(req)
  if (!user && req.headers.has('authorization')) return fail('Sesi berakhir, masuk lagi', 401)

  // Alias dan masa berlaku hanya untuk pengguna login
  const alias = user && typeof body?.alias === 'string' ? body.alias.trim().toLowerCase() : ''
  if (alias && (!/^[a-z0-9-]{3,30}$/.test(alias) || RESERVED.includes(alias))) {
    return fail('Alias tidak valid: 3-30 huruf, angka, atau tanda hubung', 400)
  }
  const days = !user ? 30 : [0, 7, 30, 365].includes(body?.days) ? body.days : 30

  if (!user && !(await verifyHuman(body?.token, req))) {
    return fail('Verifikasi anti-bot gagal, coba lagi', 403)
  }

  const supabase = db()
  const limit = await supabase.rpc('hit_rate_limit', {
    p_key: user ? 'user:' + user.id : rateKey('create', req),
    p_limit: user ? 50 : 5,
  })
  if (limit.error) return fail('Database bermasalah', 500)
  if (!limit.data) return fail('Batas harian sudah habis', 429)

  const verdict = await checkUrl(target.href)
  if (verdict === 'danger') return fail('Link ini terdeteksi berbahaya', 422)
  if (verdict === 'unknown') return fail('Pemeriksaan keamanan gagal, coba lagi nanti', 503)

  const expiresAt = days ? new Date(Date.now() + days * 86400000).toISOString() : null

  for (let i = 0; i < 3; i++) {
    const code = alias || makeCode()
    const { error } = await supabase.from('links').insert({
      code,
      target_url: target.href,
      expires_at: expiresAt,
      owner_id: user?.id ?? null,
    })
    if (!error) {
      const proto = req.headers.get('x-forwarded-proto') ?? 'http'
      return Response.json(
        { code, shortUrl: `${proto}://${host}/${code}`, expiresAt },
        { status: 201 },
      )
    }
    if (error.code !== '23505') break
    if (alias) return fail('Alias sudah dipakai', 409)
  }
  return fail('Gagal membuat link', 500)
}

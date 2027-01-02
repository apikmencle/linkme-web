import { randomInt } from 'node:crypto'
import { apiUser } from '../../../lib/api-key'
import { db } from '../../../lib/db'
import { hashPassword, validPassword } from '../../../lib/password'
import { checkUrl, rateKey, verifyHuman } from '../../../lib/security'
import { currentUser } from '../../../lib/server-user'
import { parseTarget } from '../../../lib/target'

const CHARS = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const RESERVED = ['api', 'report', 'dashboard', 'login', 'signup', 'admin', 'privacy', 'terms', 'auth', 'opengraph-image', 'reset-password']

const fail = (error: string, status: number) => Response.json({ error }, { status })

const makeCode = () =>
  Array.from({ length: 7 }, () => CHARS[randomInt(CHARS.length)]).join('')

// Lapis 1: 3 link per browser selamanya (cookie). Lapis 2: 10 link per IP per hari
const GUEST_LIMIT = 3
const GUEST_IP_DAILY = 10

// Jumlah link tamu yang sudah dibuat browser ini
function guestUsed(req: Request) {
  const match = /(?:^|;\s*)pxu=(\d{1,3})/.exec(req.headers.get('cookie') ?? '')
  return match ? Number(match[1]) : 0
}

// Cookie diperbarui setiap kunjungan supaya tidak cepat kedaluwarsa (maksimal browser 400 hari)
const guestCookie = (used: number) =>
  `pxu=${used}; Path=/; Max-Age=34560000; HttpOnly; SameSite=Lax; Secure`

export async function GET(req: Request) {
  const used = guestUsed(req)
  const headers: Record<string, string> = { 'cache-control': 'no-store' }
  if (used) headers['set-cookie'] = guestCookie(used)
  return Response.json({ remaining: Math.max(0, GUEST_LIMIT - used) }, { headers })
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const host = req.headers.get('host') ?? ''
  const target = parseTarget(body?.url, host)
  if (!target.href) return fail(target.error!, 400)

  // API key hanya berlaku untuk membuat link
  const bearer = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? ''
  const user = bearer.startsWith('pxy_') ? await apiUser(bearer) : await currentUser(req)
  if (!user && req.headers.has('authorization')) return fail('Sesi berakhir atau API key tidak sah', 401)

  // Alias, password, dan masa berlaku hanya untuk pengguna login
  const alias = user && typeof body?.alias === 'string' ? body.alias.trim().toLowerCase() : ''
  if (alias && (!/^[a-z0-9-]{3,30}$/.test(alias) || RESERVED.includes(alias))) {
    return fail('Alias tidak valid: 3-30 huruf, angka, atau tanda hubung', 400)
  }
  const password = user && typeof body?.password === 'string' ? body.password : ''
  if (password && !validPassword(password)) return fail('Password harus 6-100 karakter', 400)
  const days = !user ? 30 : [0, 7, 30, 365].includes(body?.days) ? body.days : 30

  if (!user && !(await verifyHuman(body?.token, req))) {
    return fail('Verifikasi anti-bot gagal, coba lagi', 403)
  }

  const used = guestUsed(req)
  if (!user && used >= GUEST_LIMIT) return fail('Kuota tamu habis, silakan daftar atau masuk', 429)

  const supabase = db()
  // Alias yang sudah dipakai ditolak sebelum kuota terpotong
  if (alias) {
    const taken = await supabase.from('links').select('id').eq('code', alias).maybeSingle()
    if (taken.error) return fail('Database bermasalah', 500)
    if (taken.data) return fail('Alias sudah dipakai', 409)
  }
  const key = user ? 'user:' + user.id : rateKey('create', req)
  // Kembalikan kuota jika gagal bukan karena kesalahan pengguna
  const refund = () => supabase.rpc('refund_rate_limit', { p_key: key })
  const limit = await supabase.rpc('hit_rate_limit', {
    p_key: key,
    p_limit: user ? 50 : GUEST_IP_DAILY,
  })
  if (limit.error) return fail('Database bermasalah', 500)
  if (!limit.data) return fail(user ? 'Batas harian sudah habis' : 'Batas harian jaringan ini habis, silakan daftar atau masuk', 429)

  const verdict = await checkUrl(target.href)
  if (verdict === 'danger') return fail('Link ini terdeteksi berbahaya', 422)
  if (verdict === 'unknown') {
    await refund()
    return fail('Pemeriksaan keamanan gagal, coba lagi nanti', 503)
  }

  const expiresAt = days ? new Date(Date.now() + days * 86400000).toISOString() : null

  for (let i = 0; i < 3; i++) {
    const code = alias || makeCode()
    const { data, error } = await supabase
      .from('links')
      .insert({
        code,
        target_url: target.href,
        expires_at: expiresAt,
        owner_id: user?.id ?? null,
        // Link berpassword baru diaktifkan setelah passwordnya tersimpan
        status: password ? 'disabled' : 'active',
      })
      .select('id')
      .single()

    if (!error) {
      if (password) {
        const saved = await supabase
          .from('link_secrets')
          .insert({ link_id: data.id, password_hash: hashPassword(password) })
        const opened = saved.error
          ? saved
          : await supabase.from('links').update({ status: 'active' }).eq('id', data.id)
        if (opened.error) {
          await supabase.from('links').delete().eq('id', data.id)
          await refund()
          return fail('Gagal menyimpan password', 500)
        }
      }
      const proto = req.headers.get('x-forwarded-proto') ?? 'http'
      return Response.json(
        { code, shortUrl: `${proto}://${host}/${code}`, expiresAt, remaining: user ? null : GUEST_LIMIT - used - 1 },
        { status: 201, headers: user ? undefined : { 'set-cookie': guestCookie(used + 1) } },
      )
    }
    if (error.code !== '23505') break
    if (alias) return fail('Alias sudah dipakai', 409)
  }
  await refund()
  return fail('Gagal membuat link', 500)
}

import { db } from '../../../lib/db'
import { hashPassword, validPassword } from '../../../lib/password'
import { checkUrl } from '../../../lib/security'
import { currentUser } from '../../../lib/server-user'
import { parseTarget } from '../../../lib/target'

const fail = (error: string, status: number) => Response.json({ error }, { status })

export async function GET(req: Request) {
  const user = await currentUser(req)
  if (!user) return fail('Silakan masuk', 401)

  // Supabase membatasi 1000 baris per permintaan, jadi diambil bertahap
  const links = []
  for (let from = 0; from < 10000; from += 1000) {
    const { data, error } = await db()
      .from('links')
      .select('id, code, target_url, status, expires_at, clicks(count), link_secrets(link_id)')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, from + 999)
    if (error) return fail('Database bermasalah', 500)
    links.push(...data)
    if (data.length < 1000) break
  }
  return Response.json({ links })
}

// Ubah tujuan, status, atau password. Link yang diblokir tidak bisa diubah
export async function PATCH(req: Request) {
  const user = await currentUser(req)
  if (!user) return fail('Silakan masuk', 401)
  const body = await req.json().catch(() => null)
  const id = String(body?.id)
  const supabase = db()

  // Pastikan link milik pengguna sebelum mengubah apa pun
  const owned = await supabase
    .from('links')
    .select('id')
    .eq('id', id)
    .eq('owner_id', user.id)
    .neq('status', 'blocked')
    .maybeSingle()
  if (owned.error) return fail('Database bermasalah', 500)
  if (!owned.data) return fail('Link tidak ditemukan atau diblokir', 404)

  if (typeof body?.password === 'string') {
    if (body.password && !validPassword(body.password)) return fail('Password harus 6-100 karakter', 400)
    const { error } = body.password
      ? await supabase
          .from('link_secrets')
          .upsert({ link_id: id, password_hash: hashPassword(body.password) })
      : await supabase.from('link_secrets').delete().eq('link_id', id)
    return error ? fail('Gagal menyimpan', 500) : Response.json({ ok: true })
  }

  const changes: { status?: string; target_url?: string; expires_at?: string | null } = {}
  // Masa berlaku baru dihitung dari sekarang, 0 = tanpa batas
  if ([0, 7, 30, 365].includes(body?.days)) changes.expires_at = body.days ? new Date(Date.now() + body.days * 86400000).toISOString() : null
  // Perpanjang: berlaku 30 hari lagi dari sekarang
  if (body?.extend === true) changes.expires_at = new Date(Date.now() + 30 * 86400000).toISOString()
  if (typeof body?.active === 'boolean') changes.status = body.active ? 'active' : 'disabled'
  if (body?.url !== undefined) {
    const target = parseTarget(body.url, req.headers.get('host') ?? '')
    if (!target.href) return fail(target.error!, 400)
    const limit = await supabase.rpc('hit_rate_limit', { p_key: 'edit:' + user.id, p_limit: 50 })
    if (limit.error || !limit.data) return fail('Batas perubahan harian sudah habis', 429)
    const verdict = await checkUrl(target.href)
    if (verdict === 'unknown') await supabase.rpc('refund_rate_limit', { p_key: 'edit:' + user.id })
    if (verdict !== 'safe') return fail('Link tujuan ditolak atau gagal diperiksa', 422)
    changes.target_url = target.href
  }
  if (!Object.keys(changes).length) return fail('Tidak ada perubahan', 400)

  const { error } = await supabase
    .from('links')
    .update(changes)
    .eq('id', id)
    .eq('owner_id', user.id)
    .neq('status', 'blocked')
  return error ? fail('Gagal menyimpan', 500) : Response.json({ ok: true })
}

export async function DELETE(req: Request) {
  const user = await currentUser(req)
  if (!user) return fail('Silakan masuk', 401)
  const id = new URL(req.url).searchParams.get('id') ?? ''

  const { data, error } = await db()
    .from('links')
    .delete()
    .eq('id', id)
    .eq('owner_id', user.id)
    .neq('status', 'blocked')
    .select('id')
  if (error) return fail('Gagal menghapus', 500)
  if (!data.length) return fail('Link tidak ditemukan atau diblokir', 404)
  return Response.json({ ok: true })
}

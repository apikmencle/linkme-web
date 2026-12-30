import { db } from '../../../lib/db'
import { checkUrl } from '../../../lib/security'
import { currentUser } from '../../../lib/server-user'
import { parseTarget } from '../../../lib/target'

const fail = (error: string, status: number) => Response.json({ error }, { status })

export async function GET(req: Request) {
  const user = await currentUser(req)
  if (!user) return fail('Silakan masuk', 401)

  const { data, error } = await db()
    .from('links')
    .select('id, code, target_url, status, expires_at, clicks(count)')
    .eq('owner_id', user.id)
    .order('created_at', { ascending: false })
    .limit(100)
  if (error) return fail('Database bermasalah', 500)
  return Response.json({ links: data })
}

// Ubah tujuan atau aktif/nonaktif. Link yang diblokir tidak bisa diubah
export async function PATCH(req: Request) {
  const user = await currentUser(req)
  if (!user) return fail('Silakan masuk', 401)
  const body = await req.json().catch(() => null)
  const changes: { status?: string; target_url?: string } = {}

  if (typeof body?.active === 'boolean') changes.status = body.active ? 'active' : 'disabled'

  const supabase = db()
  if (body?.url !== undefined) {
    const target = parseTarget(body.url, req.headers.get('host') ?? '')
    if (!target.href) return fail(target.error!, 400)
    const limit = await supabase.rpc('hit_rate_limit', { p_key: 'edit:' + user.id, p_limit: 50 })
    if (limit.error || !limit.data) return fail('Batas perubahan harian sudah habis', 429)
    const verdict = await checkUrl(target.href)
    if (verdict !== 'safe') return fail('Link tujuan ditolak atau gagal diperiksa', 422)
    changes.target_url = target.href
  }
  if (!Object.keys(changes).length) return fail('Tidak ada perubahan', 400)

  // Filter owner_id memastikan hanya pemilik yang bisa mengubah
  const { data, error } = await supabase
    .from('links')
    .update(changes)
    .eq('id', String(body?.id))
    .eq('owner_id', user.id)
    .neq('status', 'blocked')
    .select('id')
  if (error) return fail('Gagal menyimpan', 500)
  if (!data.length) return fail('Link tidak ditemukan atau diblokir', 404)
  return Response.json({ ok: true })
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

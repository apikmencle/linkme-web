import { db } from '../../../lib/db'
import { currentUser } from '../../../lib/server-user'

const fail = (error: string, status: number) => Response.json({ error }, { status })

// Peran diperiksa di server pada setiap permintaan
async function isAdmin(req: Request) {
  const user = await currentUser(req)
  if (!user) return false
  const { data } = await db().from('profiles').select('role').eq('id', user.id).maybeSingle()
  return data?.role === 'admin'
}

export async function GET(req: Request) {
  if (!(await isAdmin(req))) return fail('Khusus admin', 403)
  const { data, error } = await db()
    .from('reports')
    .select('id, reason, created_at, links(code, target_url, status)')
    .eq('status', 'open')
    .order('created_at', { ascending: true })
    .limit(100)
  if (error) return fail('Database bermasalah', 500)
  return Response.json({ reports: data })
}

// action: 'block' | 'unblock' (memakai code), 'reject' (memakai reportId)
export async function POST(req: Request) {
  if (!(await isAdmin(req))) return fail('Khusus admin', 403)
  const body = await req.json().catch(() => null)
  const supabase = db()

  if (body?.action === 'reject') {
    const { error } = await supabase
      .from('reports')
      .update({ status: 'rejected' })
      .eq('id', Number(body.reportId))
    return error ? fail('Gagal menyimpan', 500) : Response.json({ ok: true })
  }

  if (body?.action !== 'block' && body?.action !== 'unblock') return fail('Aksi tidak dikenal', 400)

  const { data, error } = await supabase
    .from('links')
    .update({ status: body.action === 'block' ? 'blocked' : 'active' })
    .eq('code', String(body.code))
    .select('id')
  if (error) return fail('Gagal menyimpan', 500)
  if (!data.length) return fail('Kode tidak ditemukan', 404)

  if (body.action === 'block') {
    const done = await supabase
      .from('reports')
      .update({ status: 'resolved' })
      .eq('link_id', data[0].id)
      .eq('status', 'open')
    if (done.error) return fail('Link diblokir, tetapi laporan gagal ditutup', 500)
  }
  return Response.json({ ok: true })
}

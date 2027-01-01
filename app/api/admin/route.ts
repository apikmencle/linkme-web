import { db } from '../../../lib/db'
import { currentUser } from '../../../lib/server-user'

const fail = (error: string, status: number) => Response.json({ error }, { status })
const done = () => Response.json({ ok: true })

async function isAdmin(req: Request) {
  const user = await currentUser(req)
  if (!user) return false
  const { data } = await db().from('profiles').select('role').eq('id', user.id).maybeSingle()
  return data?.role === 'admin'
}

export async function GET(req: Request) {
  if (!(await isAdmin(req))) return fail('Khusus admin', 403)
  const supabase = db()
  const total = (table: string) => supabase.from(table).select('*', { count: 'exact', head: true })
  const [users, links, clicks, latest, closed] = await Promise.all([
    total('profiles'),
    total('links'),
    total('clicks'),
    supabase.from('links').select('code, target_url, status').order('created_at', { ascending: false }).limit(20),
    supabase.from('reports').select('id, reason, status, links(code)').neq('status', 'open').order('created_at', { ascending: false }).limit(20),
  ])
  if ([users, links, clicks, latest, closed].some((r) => r.error)) return fail('Database bermasalah', 500)
  const { data, error } = await supabase
    .from('reports')
    .select('id, reason, created_at, links(code, target_url, status)')
    .eq('status', 'open')
    .order('created_at', { ascending: true })
    .limit(100)
  if (error) return fail('Database bermasalah', 500)
  return Response.json({
    reports: data,
    totals: { users: users.count, links: links.count, clicks: clicks.count },
    latest: latest.data,
    closed: closed.data,
  })
}

// block/unblock: link. ban/unban: pemilik link. reject: laporan
export async function POST(req: Request) {
  if (!(await isAdmin(req))) return fail('Khusus admin', 403)
  const body = await req.json().catch(() => null)
  const action = body?.action
  const supabase = db()

  if (action === 'reject') {
    const { error } = await supabase.from('reports').update({ status: 'rejected' }).eq('id', Number(body.reportId))
    return error ? fail('Gagal menyimpan', 500) : done()
  }
  if (!['block', 'unblock', 'ban', 'unban'].includes(action)) return fail('Aksi tidak dikenal', 400)

  const link = await supabase.from('links').select('id, owner_id').eq('code', String(body.code)).maybeSingle()
  if (link.error) return fail('Database bermasalah', 500)
  if (!link.data) return fail('Kode tidak ditemukan', 404)
  const { id, owner_id } = link.data

  if (action === 'ban' || action === 'unban') {
    if (!owner_id) return fail('Link tamu tidak punya pemilik', 400)
    const owner = await supabase.from('profiles').select('role').eq('id', owner_id).maybeSingle()
    if (owner.error) return fail('Database bermasalah', 500)
    if (owner.data?.role === 'admin') return fail('Admin tidak bisa diblokir', 400)
    const saved = await supabase.from('profiles').update({ banned: action === 'ban' }).eq('id', owner_id)
    if (saved.error) return fail('Gagal menyimpan', 500)
    if (action === 'unban') return done()

    const all = await supabase.from('links').update({ status: 'blocked' }).eq('owner_id', owner_id).select('id')
    if (all.error) return fail('Pengguna diblokir, tetapi link gagal diblokir', 500)
    const closed = await supabase
      .from('reports')
      .update({ status: 'resolved' })
      .in('link_id', all.data.map((l) => l.id))
      .eq('status', 'open')
    return closed.error ? fail('Diblokir, tetapi laporan gagal ditutup', 500) : done()
  }

  const saved = await supabase.from('links').update({ status: action === 'block' ? 'blocked' : 'active' }).eq('id', id)
  if (saved.error) return fail('Gagal menyimpan', 500)
  if (action === 'block') {
    const closed = await supabase.from('reports').update({ status: 'resolved' }).eq('link_id', id).eq('status', 'open')
    if (closed.error) return fail('Link diblokir, tetapi laporan gagal ditutup', 500)
  }
  return done()
}

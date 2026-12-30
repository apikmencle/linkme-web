import { db } from '../../../lib/db'
import { rateKey, verifyHuman } from '../../../lib/security'

const fail = (error: string, status: number) => Response.json({ error }, { status })

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const code = typeof body?.code === 'string' ? body.code : ''
  const reason = typeof body?.reason === 'string' ? body.reason.trim() : ''

  if (!/^[A-Za-z0-9-]{3,30}$/.test(code)) return fail('Link tidak valid', 400)
  if (reason.length < 3 || reason.length > 500) return fail('Alasan harus 3-500 karakter', 400)
  if (!(await verifyHuman(body?.token, req))) {
    return fail('Verifikasi anti-bot gagal, coba lagi', 403)
  }

  const supabase = db()
  const limit = await supabase.rpc('hit_rate_limit', { p_key: rateKey('report', req), p_limit: 3 })
  if (limit.error) return fail('Database bermasalah', 500)
  if (!limit.data) return fail('Batas laporan harian sudah habis', 429)

  const { data: link, error } = await supabase
    .from('links')
    .select('id')
    .eq('code', code)
    .maybeSingle()
  if (error) return fail('Database bermasalah', 500)
  if (!link) return fail('Link tidak ditemukan', 404)

  const saved = await supabase.from('reports').insert({ link_id: link.id, reason })
  if (saved.error) return fail('Gagal menyimpan laporan', 500)
  return Response.json({ ok: true }, { status: 201 })
}

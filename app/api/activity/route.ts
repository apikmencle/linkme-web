import { db } from '../../../lib/db'
import { currentUser } from '../../../lib/server-user'

const fail = (error: string, status: number) => Response.json({ error }, { status })
const SIZE = 20

// Klik terbaru pada link milik pengguna, 20 per halaman
export async function GET(req: Request) {
  const user = await currentUser(req)
  if (!user) return fail('Silakan masuk', 401)
  const params = new URL(req.url).searchParams
  const linkId = params.get('link')
  const page = Math.min(500, Math.max(0, Math.floor(Number(params.get('page'))) || 0))

  let query = db()
    .from('clicks')
    .select('id, clicked_at, referrer, country, device, city, os, browser, lang, links!inner(code, target_url, owner_id)')
    .eq('links.owner_id', user.id)
    .order('clicked_at', { ascending: false })
    .order('id', { ascending: false })
    .range(page * SIZE, page * SIZE + SIZE)
  if (linkId) query = query.eq('link_id', linkId)
  const { data, error } = await query
  if (error) return fail('Database bermasalah', 500)
  // Diambil satu baris lebih untuk tahu apakah masih ada halaman berikutnya
  return Response.json({ rows: data.slice(0, SIZE), more: data.length > SIZE })
}

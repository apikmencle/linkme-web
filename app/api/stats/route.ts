import { db } from '../../../lib/db'
import { currentUser } from '../../../lib/server-user'

const fail = (error: string, status: number) => Response.json({ error }, { status })

const WIB = 7 * 3600000
const DAY = 86400000
const dayKey = (time: number) => new Date(time + WIB).toISOString().slice(0, 10)

// Statistik 7 atau 30 hari (WIB). Tanpa parameter link = semua link milik pengguna
export async function GET(req: Request) {
  const user = await currentUser(req)
  if (!user) return fail('Silakan masuk', 401)
  const params = new URL(req.url).searchParams
  const linkId = params.get('link')
  const range = params.get('days') === '30' ? 30 : 7

  const now = Date.now()
  const start = Math.floor((now + WIB) / DAY) * DAY - WIB - (range - 1) * DAY
  const rows: { clicked_at: string; referrer: string | null; country: string | null; device: string | null }[] = []

  // Supabase membatasi 1000 baris per permintaan
  for (let from = 0; from < 10000; from += 1000) {
    let query = db()
      .from('clicks')
      .select('clicked_at, referrer, country, device, links!inner(owner_id)')
      .eq('links.owner_id', user.id)
      .gte('clicked_at', new Date(start).toISOString())
      .order('clicked_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + 999)
    if (linkId) query = query.eq('link_id', linkId)
    const { data, error } = await query
    if (error) return fail('Database bermasalah', 500)
    rows.push(...data)
    if (data.length < 1000) break
  }

  const days = Array.from({ length: range }, (_, i) => ({ date: dayKey(start + i * DAY), count: 0 }))
  for (const row of rows) {
    const day = days.find((d) => d.date === dayKey(Date.parse(row.clicked_at)))
    if (day) day.count++
  }

  const top = (field: 'referrer' | 'country' | 'device', empty: string) => {
    const counts = new Map<string, number>()
    for (const row of rows) {
      const name = row[field] || empty
      counts.set(name, (counts.get(name) ?? 0) + 1)
    }
    return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5)
  }

  return Response.json({
    total: rows.length,
    truncated: rows.length >= 10000,
    days,
    referrers: top('referrer', 'Langsung'),
    countries: top('country', 'Tidak diketahui'),
    devices: top('device', 'Tidak diketahui'),
  })
}

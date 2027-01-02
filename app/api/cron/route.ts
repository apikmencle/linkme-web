import { db } from '../../../lib/db'

const fail = (error: string, status: number) => Response.json({ error }, { status })

// Mengembalikan daftar URL berbahaya. Gagal = lempar error
async function findThreats(urls: string[]) {
  const key = process.env.SAFE_BROWSING_API_KEY
  if (!key) throw new Error('SAFE_BROWSING_API_KEY belum diisi')
  const res = await fetch(
    `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(key)}`,
    {
      method: 'POST',
      cache: 'no-store',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client: { clientId: 'pixyurl', clientVersion: '1.0' },
        threatInfo: {
          threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE'],
          platformTypes: ['ANY_PLATFORM'],
          threatEntryTypes: ['URL'],
          threatEntries: urls.map((url) => ({ url })),
        },
      }),
    },
  )
  if (!res.ok) throw new Error('Safe Browsing ' + res.status)
  const data = await res.json()
  return new Set<string>((data.matches ?? []).map((m: { threat: { url: string } }) => m.threat.url))
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return fail('Tidak diizinkan', 401)
  }

  const supabase = db()
  let last = '00000000-0000-0000-0000-000000000000'
  let checked = 0
  let blocked = 0

  try {
    for (;;) {
      const { data, error } = await supabase
        .from('links')
        .select('id, target_url')
        .eq('status', 'active')
        .gt('id', last)
        .order('id')
        .limit(500)
      if (error) return fail('Database bermasalah', 500)
      if (!data.length) break

      const bad = await findThreats(data.map((l) => l.target_url))
      const ids = data.filter((l) => bad.has(l.target_url)).map((l) => l.id)
      if (ids.length) {
        const update = await supabase.from('links').update({ status: 'blocked' }).in('id', ids)
        if (update.error) return fail('Gagal memblokir', 500)
      }
      checked += data.length
      blocked += ids.length
      last = data[data.length - 1].id
    }
  } catch (e) {
    console.error(e)
    return fail('Pemeriksaan gagal', 502)
  }

  // Bersihkan data pembatas yang sudah lama
  const old = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10)
  await supabase.from('rate_limits').delete().lt('day', old)

  // Rincian pengunjung dikosongkan setelah 90 hari, hitungan klik tetap ada
  const cutoff = new Date(Date.now() - 90 * 86400000).toISOString()
  const cleared = await supabase
    .from('clicks')
    .update({ city: null, os: null, browser: null, lang: null })
    .lt('clicked_at', cutoff)
    .or('city.not.is.null,os.not.is.null,browser.not.is.null,lang.not.is.null')
  if (cleared.error) return fail('Gagal membersihkan data klik', 500)

  return Response.json({ checked, blocked })
}

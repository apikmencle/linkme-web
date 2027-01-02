import { after } from 'next/server'
import { visitor } from '../../lib/visitor'
import { db } from '../../lib/db'
import { checkPassword } from '../../lib/password'
import { rateKey } from '../../lib/security'

type Context = { params: Promise<{ code: string }> }

const page = (body: string, status: number) =>
  new Response(
    `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PixyURL</title><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/all.min.css"><body style="margin:0;background:#2457f5;color:#fff;font-family:sans-serif;text-align:center;padding:25vh 24px">${body}<p><a href="/" style="color:#c8f53c">Buat link di PixyURL</a></p>`,
    { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } },
  )

const info = (message: string, status: number) => page(`<h1>${message}</h1>`, status)

// Pesan hanya teks tetap dari kode ini, bukan dari pengunjung
const passwordForm = (status: number, message = '') =>
  page(
    `<h1><i class="fa-solid fa-lock" aria-hidden="true"></i> Link ini dikunci</h1><p>${message}</p><form method="post" style="max-width:320px;margin:auto"><input name="password" type="password" required autocomplete="off" aria-label="Password" placeholder="Password" style="box-sizing:border-box;width:100%;padding:14px;border:0;border-radius:14px;font-size:16px"><button style="width:100%;margin-top:12px;padding:14px;border:0;border-radius:14px;background:#c8f53c;color:#0d1333;font-weight:bold;font-size:16px">Buka link</button></form>`,
    status,
  )

// Mengembalikan link yang boleh dibuka, atau halaman pesan
async function findLink(code: string) {
  if (!/^[A-Za-z0-9-]{3,30}$/.test(code)) return { stop: info('Link tidak ditemukan', 404) }
  const supabase = db()
  const { data: link, error } = await supabase
    .from('links')
    .select('id, target_url, status, expires_at')
    .eq('code', code)
    .maybeSingle()
  if (error) return { stop: info('Sedang ada gangguan, coba lagi', 500) }
  if (!link) return { stop: info('Link tidak ditemukan', 404) }
  if (link.status !== 'active') return { stop: info('Link ini tidak aktif', 410) }
  if (link.expires_at && new Date(link.expires_at) < new Date()) {
    return { stop: info('Link ini sudah kedaluwarsa', 410) }
  }
  const secret = await supabase
    .from('link_secrets')
    .select('password_hash')
    .eq('link_id', link.id)
    .maybeSingle()
  if (secret.error) return { stop: info('Sedang ada gangguan, coba lagi', 500) }
  return { link, hash: secret.data?.password_hash as string | undefined }
}

function go(req: Request, link: { id: string; target_url: string }, status: number) {
  const ua = req.headers.get('user-agent') ?? ''
  const device = /bot|crawl|spider|slurp|preview|facebookexternalhit|^whatsapp/i.test(ua) ? 'bot' : /mobi|android/i.test(ua) ? 'mobile' : 'desktop'
  const country = req.headers.get('x-vercel-ip-country')
  const details = visitor(req)
  const purpose = `${req.headers.get('sec-purpose') ?? ''} ${req.headers.get('purpose') ?? ''}`
  const skip = req.method === 'HEAD' || /prefetch|prerender/i.test(purpose)
  let referrer: string | null = null
  try {
    referrer = new URL(req.headers.get('referer') ?? '').host
  } catch {}

  // Maksimal 20 klik tercatat per link per pengunjung per hari. Redirect tetap jalan
  after(async () => {
    // Bot, pratinjau HEAD, dan pemuatan awal oleh browser tidak dihitung
    if (device === 'bot' || skip) return
    const supabase = db()
    // Permintaan ganda dari pengunjung yang sama dalam jendela 10 detik dihitung sekali
    const bucket = Math.floor(Date.now() / 10000)
    const first = await supabase.rpc('hit_rate_limit', { p_key: rateKey(`dup:${link.id}:${bucket}`, req), p_limit: 1 })
    if (!first.data) return
    const limit = await supabase.rpc('hit_rate_limit', { p_key: rateKey('click:' + link.id, req), p_limit: 20 })
    if (limit.data) await supabase.from('clicks').insert({ link_id: link.id, referrer, country, device, ...details })
  })

  return new Response(null, {
    status,
    headers: { location: link.target_url, 'cache-control': 'no-store' },
  })
}

export async function GET(req: Request, { params }: Context) {
  const { code } = await params
  const found = await findLink(code)
  if (!found.link) return found.stop
  return found.hash ? passwordForm(200) : go(req, found.link, 302)
}

export async function POST(req: Request, { params }: Context) {
  const { code } = await params
  const found = await findLink(code)
  if (!found.link) return found.stop
  if (!found.hash) return go(req, found.link, 303)

  // Maksimal 10 password salah per link per pengunjung per hari (reset 07.00 WIB)
  const key = rateKey('pw:' + code, req)
  const limit = await db().rpc('hit_rate_limit', { p_key: key, p_limit: 10 })
  if (limit.error) return info('Sedang ada gangguan, coba lagi', 500)
  if (!limit.data) return info('Terlalu banyak percobaan, coba lagi besok', 429)

  const form = await req.formData().catch(() => null)
  const password = String(form?.get('password') ?? '')
  if (password.length > 100 || !checkPassword(password, found.hash)) {
    return passwordForm(401, 'Password salah')
  }
  return go(req, found.link, 303)
}

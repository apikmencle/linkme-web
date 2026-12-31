import { after } from 'next/server'
import { db } from '../../lib/db'

const info = (message: string, status: number) =>
  new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>PixyURL</title><body style="margin:0;background:#2457f5;color:#fff;font-family:sans-serif;text-align:center"><h1 style="margin:30vh 20px 16px">${message}</h1><a href="/" style="color:#c8f53c">Buat link di PixyURL</a>`,
    { status, headers: { 'content-type': 'text/html; charset=utf-8' } },
  )

export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  if (!/^[A-Za-z0-9-]{3,30}$/.test(code)) return info('Link tidak ditemukan', 404)

  const supabase = db()
  const { data: link, error } = await supabase
    .from('links')
    .select('id, target_url, status, expires_at')
    .eq('code', code)
    .maybeSingle()

  if (error) return info('Sedang ada gangguan, coba lagi', 500)
  if (!link) return info('Link tidak ditemukan', 404)
  if (link.status !== 'active') return info('Link ini tidak aktif', 410)
  if (link.expires_at && new Date(link.expires_at) < new Date()) {
    return info('Link ini sudah kedaluwarsa', 410)
  }

  const ua = req.headers.get('user-agent') ?? ''
  const device = /bot|crawl|spider/i.test(ua) ? 'bot' : /mobi|android/i.test(ua) ? 'mobile' : 'desktop'
  const country = req.headers.get('x-vercel-ip-country')
  let referrer: string | null = null
  try {
    referrer = new URL(req.headers.get('referer') ?? '').host
  } catch {}

  // Dicatat setelah respons terkirim agar redirect tetap cepat
  after(async () => {
    await supabase.from('clicks').insert({ link_id: link.id, referrer, country, device })
  })

  return new Response(null, {
    status: 302,
    headers: { location: link.target_url, 'cache-control': 'no-store' },
  })
}

#!/usr/bin/env bash
# LinkMe - backend v1: buat link (tamu), redirect, catat klik
# Jalankan dari dalam folder proyek linkme.
set -e

if ! grep -q '"next"' package.json 2>/dev/null; then
  echo "Jalankan dari folder proyek: cd ~/linkme"
  exit 1
fi

# create-next-app bisa memakai folder app/ atau src/app/
if [ -d src/app ]; then ROOT=src; else ROOT=.; fi
mkdir -p "$ROOT/lib" "$ROOT/app/api/links" "$ROOT/app/[code]"

cat > "$ROOT/lib/db.ts" <<'EOF'
import { createClient } from '@supabase/supabase-js'

// Hanya untuk server. Jangan pernah diimpor di komponen 'use client'.
export function db() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) throw new Error('Env Supabase belum diisi')
  return createClient(url, key, { auth: { persistSession: false } })
}
EOF

cat > "$ROOT/app/api/links/route.ts" <<'EOF'
import { createHash, randomInt } from 'node:crypto'
import { db } from '../../../lib/db'

const CHARS = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const GUEST_LIMIT = 5
const GUEST_DAYS = 30

const fail = (error: string, status: number) => Response.json({ error }, { status })

const makeCode = () =>
  Array.from({ length: 7 }, () => CHARS[randomInt(CHARS.length)]).join('')

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const raw = typeof body?.url === 'string' ? body.url.trim() : ''

  let target: URL
  try {
    target = new URL(raw)
  } catch {
    return fail('URL tidak valid', 400)
  }
  if (!['http:', 'https:'].includes(target.protocol)) {
    return fail('Hanya link http atau https', 400)
  }
  if (target.username || target.password || target.href.length > 2048) {
    return fail('URL tidak diizinkan', 400)
  }
  const host = req.headers.get('host') ?? ''
  if (target.host === host) return fail('Tidak bisa memendekkan link LinkMe', 400)

  const salt = process.env.IP_HASH_SALT
  if (!salt) return fail('Server belum dikonfigurasi', 500)
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local'
  const key = 'create:' + createHash('sha256').update(salt + ip).digest('hex')

  const supabase = db()
  const limit = await supabase.rpc('hit_rate_limit', { p_key: key, p_limit: GUEST_LIMIT })
  if (limit.error) return fail('Database bermasalah', 500)
  if (!limit.data) return fail('Batas harian tamu sudah habis', 429)

  const expiresAt = new Date(Date.now() + GUEST_DAYS * 86400000).toISOString()

  for (let i = 0; i < 3; i++) {
    const code = makeCode()
    const { error } = await supabase
      .from('links')
      .insert({ code, target_url: target.href, expires_at: expiresAt })
    if (!error) {
      const proto = req.headers.get('x-forwarded-proto') ?? 'http'
      return Response.json(
        { code, shortUrl: `${proto}://${host}/${code}`, expiresAt },
        { status: 201 },
      )
    }
    if (error.code !== '23505') break // 23505 = kode kembar, coba lagi
  }
  return fail('Gagal membuat link', 500)
}
EOF

cat > "$ROOT/app/[code]/route.ts" <<'EOF'
import { after } from 'next/server'
import { db } from '../../lib/db'

const info = (message: string, status: number) =>
  new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>LinkMe</title><p style="font-family:sans-serif;text-align:center;margin-top:30vh">${message}</p>`,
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
EOF

npm install @supabase/supabase-js

# File rahasia lokal: dibuat sekali, tidak ikut ke GitHub
if [ ! -f .env.local ]; then
  SALT=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
  printf 'SUPABASE_URL=\nSUPABASE_SECRET_KEY=\nIP_HASH_SALT=%s\n' "$SALT" > .env.local
fi

if ! git check-ignore -q .env.local; then
  echo '.env*' >> .gitignore
fi

echo
echo "Selesai. Sekarang isi .env.local dengan: nano .env.local"

// Domain milik PixyURL. Link ke sini ditolak agar tidak berputar
const OWN = ['pixyurl.my.id', 'linkme-web.vercel.app']

// Pemendek link lain menyembunyikan tujuan asli dari pemeriksaan keamanan
const SHORTENERS = [
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'is.gd', 'v.gd', 'ow.ly', 'buff.ly', 'rebrand.ly',
  'cutt.ly', 's.id', 'shorturl.at', 'rb.gy', 't.ly', 'tiny.cc', 'bl.ink', 'lnkd.in',
]

const clean = (hostname: string) => hostname.toLowerCase().replace(/\.+$/, '').replace(/^www\./, '')

// Validasi URL tujuan. Mengembalikan pesan error atau URL yang sudah dirapikan
export function parseTarget(raw: unknown, host: string) {
  let url: URL
  try {
    url = new URL(typeof raw === 'string' ? raw.trim() : '')
  } catch {
    return { error: 'URL tidak valid' }
  }
  if (!['http:', 'https:'].includes(url.protocol)) return { error: 'Hanya link http atau https' }
  if (url.username || url.password || url.href.length > 2048) return { error: 'URL tidak diizinkan' }
  const name = clean(url.hostname)
  // Alamat deployment Vercel milik project ini juga ditolak
  const preview = name.startsWith('linkme-') && name.endsWith('-apikmencles-projects.vercel.app')
  if (url.host === host || OWN.includes(name) || preview) return { error: 'Tidak bisa memendekkan link PixyURL' }
  if (SHORTENERS.includes(name)) return { error: 'Link yang sudah dipendekkan tidak diterima, pakai tujuan aslinya' }
  return { href: url.href }
}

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
  if (url.host === host) return { error: 'Tidak bisa memendekkan link PixyURL' }
  return { href: url.href }
}

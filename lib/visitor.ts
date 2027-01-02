// Rincian pengunjung dari header permintaan. Alamat IP tidak disimpan
const pick = (ua: string, list: [RegExp, string][]) => list.find(([re]) => re.test(ua))?.[1] ?? null

export function visitor(req: Request) {
  const ua = req.headers.get('user-agent') ?? ''
  let city: string | null = null
  try {
    city = decodeURIComponent(req.headers.get('x-vercel-ip-city') ?? '').slice(0, 80) || null
  } catch {}
  const lang = /^[a-z]{2}/i.exec(req.headers.get('accept-language') ?? '')?.[0].toUpperCase() ?? null
  // Urutan penting: browser turunan juga menyebut Chrome dan Safari
  const os = pick(ua, [[/android/i, 'Android'], [/iphone|ipad|ipod/i, 'iOS'], [/windows/i, 'Windows'], [/mac os/i, 'macOS'], [/linux/i, 'Linux']])
  const browser = pick(ua, [[/FBAN|FBAV/, 'Facebook'], [/Instagram/, 'Instagram'], [/edg/i, 'Edge'], [/opr|opera/i, 'Opera'], [/samsungbrowser/i, 'Samsung Internet'], [/firefox|fxios/i, 'Firefox'], [/chrome|crios/i, 'Chrome'], [/safari/i, 'Safari']])
  return { city, lang, os, browser }
}

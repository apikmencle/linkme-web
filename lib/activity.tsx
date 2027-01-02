'use client'

import { useEffect, useState } from 'react'
import { Icon } from './icon'

type Row = {
  id: string
  clicked_at: string
  referrer: string | null
  country: string | null
  device: string | null
  city: string | null
  os: string | null
  browser: string | null
  lang: string | null
  links: { code: string; target_url: string }
}

const OS_ICON: Record<string, string> = { Android: 'android', iOS: 'apple', macOS: 'apple', Windows: 'windows', Linux: 'linux' }

function ago(value: string) {
  const minutes = Math.round((Date.parse(value) - Date.now()) / 60000)
  const f = new Intl.RelativeTimeFormat('id-ID', { numeric: 'auto' })
  if (minutes > -60) return f.format(Math.min(0, minutes), 'minute')
  if (minutes > -1440) return f.format(Math.round(minutes / 60), 'hour')
  return f.format(Math.round(minutes / 1440), 'day')
}

function place(city: string | null, code: string | null) {
  if (!code || !/^[A-Z]{2}$/.test(code)) return 'Lokasi tidak diketahui'
  const flag = String.fromCodePoint(...[...code].map((c) => 127397 + c.charCodeAt(0)))
  const country = new Intl.DisplayNames(['id'], { type: 'region' }).of(code)
  return `${flag} ${city ? city + ', ' : ''}${country}`
}

const source = (host: string | null) =>
  !host ? 'Langsung' : /(^|\.)facebook\.com$/.test(host) ? 'Facebook' : /(^|\.)instagram\.com$/.test(host) ? 'Instagram' : host

export function Activity({ token, linkId, version }: { token: string; linkId: string; version: unknown }) {
  const [page, setPage] = useState(0)
  const [data, setData] = useState<{ rows: Row[]; more: boolean } | null>(null)
  const [error, setError] = useState(false)
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let active = true
    fetch(`/api/activity?page=${page}${linkId ? `&link=${linkId}` : ''}`, { headers: { authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((d) => {
        if (!active) return
        setData(d)
        setError(false)
      })
      .catch(() => active && setError(true))
    return () => {
      active = false
    }
  }, [token, linkId, version, page, refresh])

  const button = 'rounded-lg border border-gray-400/50 px-3 py-1.5 text-sm disabled:opacity-40'

  return (
    <section className="rise flex flex-col gap-3 rounded-3xl bg-white p-5 text-sm shadow-lg shadow-ink/10">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold"><Icon name="clock-rotate-left" className="mr-2 text-blue-600" />Aktivitas terbaru</h2>
        <button className={button} onClick={() => setRefresh((n) => n + 1)} aria-label="Muat ulang"><Icon name="rotate-right" /></button>
      </div>
      {error && <p role="alert">Gagal memuat aktivitas.</p>}
      {data?.rows.length === 0 && <p className="opacity-60">Belum ada klik.</p>}
      {data?.rows.map((r) => (
        <article key={r.id} className="flex flex-col gap-1 border-t border-gray-400/30 pt-3">
          <p className="flex justify-between gap-3">
            <strong className="truncate text-blue-600">/{r.links.code}</strong>
            <span className="shrink-0 text-xs opacity-60">{ago(r.clicked_at)}</span>
          </p>
          <p className="truncate text-xs opacity-60">{r.links.target_url}</p>
          <p>{place(r.city, r.country)}</p>
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            <span>{r.os && OS_ICON[r.os] ? <Icon brand name={OS_ICON[r.os]} className="mr-1.5" /> : <Icon name="mobile-screen" className="mr-1.5" />}{r.os ?? r.device}</span>
            {r.browser && <span><Icon name="globe" className="mr-1.5" />{r.browser}</span>}
            <span><Icon name="share-from-square" className="mr-1.5" />{source(r.referrer)}</span>
            {r.lang && <span><Icon name="language" className="mr-1.5" />{r.lang}</span>}
          </p>
        </article>
      ))}
      {(page > 0 || data?.more) && (
        <div className="flex justify-between">
          <button className={button} disabled={page === 0} onClick={() => setPage(page - 1)}>Lebih baru</button>
          <button className={button} disabled={!data?.more} onClick={() => setPage(page + 1)}>Lebih lama</button>
        </div>
      )}
    </section>
  )
}

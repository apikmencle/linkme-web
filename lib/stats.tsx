'use client'

import { useEffect, useState } from 'react'

type Data = {
  total: number
  truncated: boolean
  days: { date: string; count: number }[]
  referrers: [string, number][]
  countries: [string, number][]
  devices: [string, number][]
}

// version berubah = muat ulang
export function Stats({ token, linkId, version }: { token: string; linkId?: string; version?: unknown }) {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState(false)
  const [range, setRange] = useState(7)

  useEffect(() => {
    let current = true
    fetch(`/api/stats?days=${range}${linkId ? `&link=${linkId}` : ''}`, {
      headers: { authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((d) => current && (setData(d), setError(false)))
      .catch(() => current && setError(true))
    return () => {
      current = false
    }
  }, [token, linkId, version, range])

  if (error) return <p className="text-sm">Statistik gagal dimuat.</p>
  if (!data) return <p className="text-sm">Memuat statistik...</p>

  const max = Math.max(1, ...data.days.map((d) => d.count))
  const lists: [string, [string, number][]][] = [
    ['Sumber', data.referrers],
    ['Negara', data.countries],
    ['Perangkat', data.devices],
  ]

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        {[7, 30].map((n) => (
          <button key={n} type="button" aria-pressed={range === n} onClick={() => setRange(n)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${range === n ? 'bg-blue-600 text-white' : 'border border-gray-400/50'}`}>
            {n} hari
          </button>
        ))}
      </div>
      <p className="text-sm">
        {data.truncated ? 'Lebih dari ' : ''}{data.total} klik dalam {data.days.length} hari terakhir
      </p>
      <div className={`flex h-28 items-end ${data.days.length > 7 ? 'gap-0.5' : 'gap-2'}`}>
        {data.days.map((d) => (
          <div key={d.date} title={`${d.date}: ${d.count} klik`} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            {data.days.length === 7 && <span className="text-xs">{d.count}</span>}
            <div className="w-full rounded-md bg-[#5b82ff]" style={{ height: `${Math.max(3, (d.count / max) * 70)}px` }} />
            {data.days.length === 7 && <span className="text-[10px]">{d.date.slice(8)}/{d.date.slice(5, 7)}</span>}
          </div>
        ))}
      </div>
      {data.days.length > 7 && (
        <p className="flex justify-between text-[10px] opacity-60">
          {[data.days[0], data.days[data.days.length - 1]].map((d) => <span key={d.date}>{d.date.slice(8)}/{d.date.slice(5, 7)}</span>)}
        </p>
      )}
      {lists.map(([title, rows]) => (
          <div key={title} className="text-sm">
            <p className="font-semibold">{title}</p>
            {rows.length === 0 && <p className="opacity-60">Belum ada data</p>}
            {rows.map(([name, count]) => (
              <p key={name} className="flex justify-between gap-3">
                <span className="truncate">{name}</span>
                <span>{count}</span>
              </p>
            ))}
          </div>
        ))}
    </div>
  )
}

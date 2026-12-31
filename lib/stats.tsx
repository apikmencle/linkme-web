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

  useEffect(() => {
    let current = true
    fetch(linkId ? `/api/stats?link=${linkId}` : '/api/stats', {
      headers: { authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((d) => current && (setData(d), setError(false)))
      .catch(() => current && setError(true))
    return () => {
      current = false
    }
  }, [token, linkId, version])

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
      <p className="text-sm">
        {data.truncated ? 'Lebih dari ' : ''}{data.total} klik dalam 7 hari terakhir
      </p>
      <div className="flex h-28 items-end gap-2">
        {data.days.map((d) => (
          <div key={d.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <span className="text-xs">{d.count}</span>
            <div className="w-full rounded-md bg-[#5b82ff]" style={{ height: `${Math.max(3, (d.count / max) * 70)}px` }} />
            <span className="text-[10px]">{d.date.slice(8)}/{d.date.slice(5, 7)}</span>
          </div>
        ))}
      </div>
      {linkId &&
        lists.map(([title, rows]) => (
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

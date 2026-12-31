'use client'

import { useCallback, useEffect, useState } from 'react'
import { authClient } from '../../lib/auth-client'

type Report = {
  id: number
  reason: string
  created_at: string
  links: { code: string; target_url: string; status: string } | null
}

const small = 'rounded-lg border border-gray-400/50 px-3 py-1.5 text-sm'

export default function Admin() {
  const [token, setToken] = useState<string | null | undefined>(undefined)
  const [reports, setReports] = useState<Report[]>([])
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const { data } = authClient().auth.onAuthStateChange((_e, s) => setToken(s?.access_token ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  const api = useCallback(
    async (body?: unknown) => {
      const res = await fetch('/api/admin', {
        method: body ? 'POST' : 'GET',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      return data
    },
    [token],
  )

  const load = useCallback(
    () => api().then((d) => setReports(d.reports)).catch((e) => setMessage(e.message)),
    [api],
  )

  useEffect(() => {
    if (token) load()
  }, [token, load])

  async function act(body: unknown, done: string) {
    setMessage('')
    try {
      await api(body)
      setMessage(done)
      await load()
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Gagal')
    }
  }

  if (token === undefined) return <main className="p-10 text-center">Memuat...</main>
  if (!token) {
    return (
      <main className="p-10 text-center">
        <a href="/dashboard" className="underline">Masuk dulu di dashboard</a>
      </main>
    )
  }

  const byCode = (action: 'block' | 'unblock') => {
    const value = code.trim().split('/').pop()
    if (value) act({ action, code: value }, action === 'block' ? 'Diblokir' : 'Blokir dibuka')
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-5 py-8">
      <h1 className="text-2xl font-bold">Admin</h1>

      <div className="flex gap-2">
        <input aria-label="Kode link" autoCapitalize="none" value={code} onChange={(e) => setCode(e.target.value)}
          placeholder="Kode atau link" className="min-w-0 flex-1 rounded-lg border border-gray-400/50 bg-transparent px-3" />
        <button className={small} onClick={() => byCode('block')}>Blokir</button>
        <button className={small} onClick={() => byCode('unblock')}>Buka</button>
      </div>

      {message && <p role="status" className="text-sm">{message}</p>}

      <h2 className="font-semibold">Laporan terbuka ({reports.length})</h2>
      {reports.map((r) => (
        <article key={r.id} className="flex flex-col gap-2 rounded-3xl bg-white p-5 shadow-lg shadow-ink/10 text-sm">
          <p className="font-semibold">/{r.links?.code}</p>
          {/* Sengaja teks biasa agar tidak terbuka tanpa sengaja */}
          <p className="break-all text-xs opacity-60">{r.links?.target_url}</p>
          <p>{r.reason}</p>
          <div className="flex gap-2">
            <button className={`${small} text-red-500`} onClick={() => act({ action: 'block', code: r.links?.code }, 'Diblokir')}>Blokir</button>
            <button className={small} onClick={() => act({ action: 'reject', reportId: r.id }, 'Laporan ditolak')}>Tolak laporan</button>
          </div>
        </article>
      ))}
    </main>
  )
}

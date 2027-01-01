'use client'

import { Icon } from '../../lib/icon'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { authClient } from '../../lib/auth-client'

type Report = {
  id: number
  reason: string
  links: { code: string; target_url: string; status: string } | null
}
type Overview = {
  totals: { users: number; links: number; clicks: number }
  latest: { code: string; target_url: string; status: string }[]
  closed: { id: number; reason: string; status: string; links: { code: string } | null }[]
}
type Action = 'block' | 'unblock' | 'ban' | 'unban'

const small = 'rounded-lg border border-gray-400/50 px-3 py-2 text-sm'
const DONE: Record<Action, string> = {
  block: 'Link diblokir',
  unblock: 'Blokir link dibuka',
  ban: 'Pemilik diblokir',
  unban: 'Pemilik dipulihkan',
}

export default function Admin() {
  const [token, setToken] = useState<string | null | undefined>(undefined)
  const [reports, setReports] = useState<Report[]>([])
  const [overview, setOverview] = useState<Overview | null>(null)
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('')
  const [access, setAccess] = useState<'cek' | 'ya' | 'tidak'>('cek')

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
    () =>
      api()
        .then((d) => {
          setReports(d.reports)
          setOverview(d)
          setAccess('ya')
        })
        .catch((e) => {
          setMessage(e.message)
          setAccess((a) => (a === 'ya' ? a : 'tidak'))
        }),
    [api],
  )

  useEffect(() => {
    if (token) load()
  }, [token, load])

  async function send(body: unknown, text: string) {
    setMessage('')
    try {
      await api(body)
      setMessage(text)
      await load()
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Gagal')
    }
  }

  function act(action: Action, value: string | undefined) {
    const target = value?.trim().replace(/\/+$/, '').split('/').pop()
    if (!target) return
    if (action === 'ban' && !window.confirm(`Blokir pemilik /${target} beserta semua linknya?`)) return
    send({ action, code: target }, DONE[action])
  }

  if (token === undefined) return <main className="p-10 text-center">Memuat...</main>
  if (!token) {
    return (
      <main className="p-10 text-center">
        <Link href="/login" className="underline">Masuk dulu</Link>
      </main>
    )
  }

  // Panel hanya tampil setelah server memastikan akun ini admin
  if (access === 'cek') return <main className="p-10 text-center">Memuat...</main>
  if (access === 'tidak') {
    return (
      <main className="flex flex-col items-center gap-3 p-10 text-center">
        <p>{message === 'Khusus admin' ? 'Halaman tidak ditemukan' : message}</p>
        <Link href="/" className="underline">Kembali ke beranda</Link>
      </main>
    )
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-5 py-8">
      <h1 className="text-2xl font-bold"><Icon name="user-shield" className="mr-2" />Admin</h1>

      {overview && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {([
            ['users', 'Pengguna', overview.totals.users],
            ['link', 'Link', overview.totals.links],
            ['arrow-pointer', 'Klik', overview.totals.clicks],
            ['flag', 'Laporan', reports.length],
          ] as const).map(([icon, label, value]) => (
            <section key={label} className="rounded-3xl bg-ink p-4 text-white">
              <p className="text-xs"><Icon name={icon} className="mr-1.5" />{label}</p>
              <p className="text-3xl font-bold text-lime">{value}</p>
            </section>
          ))}
        </div>
      )}

      <input aria-label="Kode link" autoCapitalize="none" value={code} onChange={(e) => setCode(e.target.value)}
        placeholder="Kode atau link pendek" className="rounded-xl border border-gray-400/50 px-4 py-3" />
      <div className="grid grid-cols-2 gap-2">
        <button className={small} onClick={() => act('block', code)}><Icon name="ban" className="mr-1.5" />Blokir link</button>
        <button className={small} onClick={() => act('unblock', code)}><Icon name="unlock" className="mr-1.5" />Buka link</button>
        <button className={`${small} text-red-500`} onClick={() => act('ban', code)}><Icon name="user-slash" className="mr-1.5" />Blokir pemilik</button>
        <button className={small} onClick={() => act('unban', code)}><Icon name="user-check" className="mr-1.5" />Pulihkan pemilik</button>
      </div>

      {message && <p role="status" className="text-sm">{message}</p>}

      <h2 className="font-semibold">Laporan terbuka ({reports.length})</h2>
      {reports.map((r) => (
        <article key={r.id} className="flex flex-col gap-2 rounded-3xl bg-white p-5 text-sm shadow-lg shadow-ink/10">
          <p className="font-semibold">/{r.links?.code}</p>
          <p className="break-all text-xs opacity-60">{r.links?.target_url}</p>
          <p>{r.reason}</p>
          <div className="grid grid-cols-3 gap-2">
            <button className={small} onClick={() => act('block', r.links?.code)}>Blokir</button>
            <button className={`${small} text-red-500`} onClick={() => act('ban', r.links?.code)}>Pemilik</button>
            <button className={small} onClick={() => send({ action: 'reject', reportId: r.id }, 'Laporan ditolak')}>Tolak</button>
          </div>
        </article>
      ))}
      {reports.length === 0 && <p className="text-sm opacity-60">Tidak ada laporan terbuka.</p>}

      <h2 className="font-semibold">Link terbaru</h2>
      {overview?.latest.map((l) => (
        <div key={l.code} className="flex items-center gap-3 rounded-2xl bg-white p-3 text-sm shadow-lg shadow-ink/10">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">/{l.code}{l.status === 'blocked' ? ' · diblokir' : ''}</p>
            <p className="break-all text-xs opacity-60">{l.target_url}</p>
          </div>
          {l.status !== 'blocked' && <button className={small} onClick={() => act('block', l.code)}><Icon name="ban" className="mr-1.5" />Blokir</button>}
        </div>
      ))}

      <h2 className="font-semibold">Riwayat laporan</h2>
      {overview?.closed.length === 0 && <p className="text-sm opacity-60">Belum ada riwayat.</p>}
      {overview?.closed.map((r) => (
        <p key={r.id} className="text-sm">/{r.links?.code} · {r.status === 'resolved' ? 'Diblokir' : 'Ditolak'} · {r.reason}</p>
      ))}
    </main>
  )
}

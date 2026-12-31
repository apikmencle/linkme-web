'use client'

import { FormEvent, useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import QRCode from 'qrcode'
import { authClient } from '../../lib/auth-client'
import { Stats } from '../../lib/stats'

type Link = {
  id: string
  code: string
  target_url: string
  status: 'active' | 'disabled' | 'blocked'
  expires_at: string | null
  clicks: { count: number }[]
  link_secrets: { link_id: string } | { link_id: string }[] | null
}

const field =
  'w-full rounded-xl border border-gray-400/50 bg-transparent px-4 py-3 outline-none focus:border-blue-600'
const small = 'rounded-lg border border-gray-400/50 px-3 py-1.5 text-sm'
const primary = 'rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white disabled:opacity-60'
const withProtocol = (v: string) =>
  /^[a-z][a-z0-9+.-]*:\/\//i.test(v.trim()) ? v.trim() : `https://${v.trim()}`

export default function Dashboard() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [links, setLinks] = useState<Link[]>([])
  const [url, setUrl] = useState('')
  const [alias, setAlias] = useState('')
  const [password, setPassword] = useState('')
  const [open, setOpen] = useState('')
  const [days, setDays] = useState(30)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const token = session?.access_token

  useEffect(() => {
    const { data } = authClient().auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const api = useCallback(
    async (path: string, method = 'GET', body?: unknown) => {
      const res = await fetch(path, {
        method,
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
      api('/api/my-links')
        .then((d) => setLinks(d.links))
        .catch((e) => setMessage(e.message)),
    [api],
  )

  useEffect(() => {
    if (token) load()
  }, [token, load])

  async function run(action: () => Promise<unknown>, done: string) {
    setMessage('')
    setLoading(true)
    try {
      await action()
      setMessage(done)
      await load()
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Gagal, coba lagi')
    } finally {
      setLoading(false)
    }
  }

  function create(e: FormEvent) {
    e.preventDefault()
    run(async () => {
      await api('/api/links', 'POST', { url: withProtocol(url), alias, days, password })
      setUrl('')
      setAlias('')
      setPassword('')
    }, 'Link dibuat')
  }

  const shortUrl = (code: string) => `${window.location.origin}/${code}`

  async function downloadQr(code: string) {
    const a = document.createElement('a')
    a.href = await QRCode.toDataURL(shortUrl(code), { width: 512, margin: 2 })
    a.download = `pixyurl-${code}.png`
    a.click()
  }

  const signIn = () =>
    authClient().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/dashboard` },
    })

  if (session === undefined) return <main className="p-10 text-center">Memuat...</main>

  if (!session) {
    return (
      <main className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center gap-4 px-5 text-center">
        <h1 className="text-2xl font-bold">Masuk ke PixyURL</h1>
        <button onClick={signIn} className={primary}>Masuk dengan Google</button>
        <a href="/" className="text-sm underline">Kembali ke beranda</a>
      </main>
    )
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-5 px-5 py-8">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="truncate text-xs opacity-60">{session.user.email}</p>
        </div>
        <button onClick={() => { setLinks([]); authClient().auth.signOut() }} className={small}>Keluar</button>
      </header>

      <section className="rise rounded-3xl bg-ink p-5 text-white">
        <p className="text-sm">Total klik dari {links.length} link</p>
        <p className="text-5xl font-bold text-lime">{links.reduce((n, l) => n + (l.clicks[0]?.count ?? 0), 0)}</p>
      </section>

      <section className="rounded-3xl bg-white p-5 shadow-lg shadow-ink/10">
        <Stats token={session.access_token} version={links} />
      </section>

      <form onSubmit={create} className="flex flex-col gap-3">
        <input required aria-label="Link panjang" inputMode="url" autoCapitalize="none" value={url}
          onChange={(e) => setUrl(e.target.value)} placeholder="Tempel link di sini" className={field} />
        <input aria-label="Alias" autoCapitalize="none" maxLength={30} value={alias}
          onChange={(e) => setAlias(e.target.value)} placeholder="Alias (opsional), mis. promo-saya" className={field} />
        <input aria-label="Password link" type="password" autoComplete="new-password" minLength={6} maxLength={100} value={password}
          onChange={(e) => setPassword(e.target.value)} placeholder="Password link (opsional)" className={field} />
        <select aria-label="Masa berlaku" value={days} onChange={(e) => setDays(Number(e.target.value))} className={field}>
          <option value={7}>Berlaku 7 hari</option>
          <option value={30}>Berlaku 30 hari</option>
          <option value={365}>Berlaku 1 tahun</option>
          <option value={0}>Tanpa batas waktu</option>
        </select>
        <button disabled={loading} className={primary}>{loading ? 'Memproses...' : 'Buat link'}</button>
      </form>

      {message && <p role="status" className="text-center text-sm">{message}</p>}

      {links.length === 0 && <p className="text-center text-sm opacity-60">Belum ada link.</p>}

      {links.map((l) => (
        <article key={l.id} className="flex flex-col gap-2 rise rounded-3xl bg-white p-5 shadow-lg shadow-ink/10">
          <a href={shortUrl(l.code)} target="_blank" rel="noreferrer" className="break-all font-semibold text-blue-600">/{l.code}</a>
          <p className="truncate text-xs opacity-60">{l.target_url}</p>
          <p className="text-xs">
            {l.clicks[0]?.count ?? 0} klik ·{' '}
            {l.status === 'active' ? 'Aktif' : l.status === 'disabled' ? 'Nonaktif' : 'Diblokir'} ·{' '}
            {l.expires_at ? `sampai ${new Date(l.expires_at).toLocaleDateString('id-ID')}` : 'tanpa batas'}
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button className={small} onClick={() => navigator.clipboard.writeText(shortUrl(l.code)).then(() => setMessage('Tersalin'))}>Salin</button>
            <button className={small} onClick={() => downloadQr(l.code)}>QR</button>
            <button className={small} aria-expanded={open === l.id} onClick={() => setOpen(open === l.id ? '' : l.id)}>Detail</button>
            {l.status !== 'blocked' && (
              <>
                <button className={small} disabled={loading} onClick={() => {
                  const next = window.prompt('Tujuan baru', l.target_url)
                  if (next) run(() => api('/api/my-links', 'PATCH', { id: l.id, url: withProtocol(next) }), 'Tujuan diubah')
                }}>Edit</button>
                <button className={small} disabled={loading} onClick={() =>
                  run(() => api('/api/my-links', 'PATCH', { id: l.id, active: l.status !== 'active' }), 'Status diubah')
                }>{l.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}</button>
                <button className={`${small} text-red-500`} disabled={loading} onClick={() => {
                  if (window.confirm(`Hapus /${l.code}? Data kliknya ikut terhapus.`))
                    run(() => api(`/api/my-links?id=${l.id}`, 'DELETE'), 'Link dihapus')
                }}>Hapus</button>
              </>
            )}
          </div>
          {open === l.id && (
            <div className="flex flex-col gap-3 border-t border-gray-400/30 pt-3">
              <Stats token={session.access_token} linkId={l.id} version={links} />
              {l.status !== 'blocked' && (() => {
                const locked = Array.isArray(l.link_secrets) ? l.link_secrets.length > 0 : !!l.link_secrets
                return (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm">{locked ? 'Dikunci password' : 'Tanpa password'}</span>
                    <button className={small} disabled={loading} onClick={() => {
                      const next = window.prompt('Password baru (minimal 6 karakter)')
                      if (next) run(() => api('/api/my-links', 'PATCH', { id: l.id, password: next }), 'Password disimpan')
                    }}>{locked ? 'Ganti' : 'Pasang'}</button>
                    {locked && (
                      <button className={small} disabled={loading} onClick={() =>
                        run(() => api('/api/my-links', 'PATCH', { id: l.id, password: '' }), 'Password dihapus')
                      }>Hapus password</button>
                    )}
                  </div>
                )
              })()}
            </div>
          )}
        </article>
      ))}
    </main>
  )
}

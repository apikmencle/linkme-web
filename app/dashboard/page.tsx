'use client'

import { Icon } from '../../lib/icon'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FormEvent, useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import QRCode from 'qrcode'
import { authClient } from '../../lib/auth-client'
import { Logo } from '../../lib/logo'
import { Stats } from '../../lib/stats'
import { Settings } from '../../lib/settings'
import { ApiPanel } from '../../lib/api-panel'
import { DashHeader } from '../../lib/dash-header'
import { Activity } from '../../lib/activity'
import { EditLink } from '../../lib/edit-link'
import { QrStudio } from '../../lib/qr-studio'

type Item = {
  id: string
  code: string
  target_url: string
  status: 'active' | 'disabled' | 'blocked'
  expires_at: string | null
  clicks: { count: number }[]
  link_secrets: { link_id: string } | { link_id: string }[] | null
}

const MENU = [
  ['ringkasan', 'Ringkasan'],
  ['buat', 'Buat link'],
  ['link', 'Link saya'],
  ['statistik', 'Statistik'],
  ['qr', 'QR kustom'],
  ['api', 'API'],
  ['pengaturan', 'Pengaturan'],
] as const
const GROUPS: [string, string[]][] = [
  ['Utama', ['ringkasan', 'buat', 'link']],
  ['Analitik', ['statistik']],
  ['Alat', ['qr', 'api']],
  ['Akun', ['pengaturan']],
]
const MENU_ICON = { ringkasan: 'house', buat: 'plus', link: 'link', statistik: 'chart-column', qr: 'qrcode', api: 'code', pengaturan: 'gear' }
type View = (typeof MENU)[number][0]

const field =
  'w-full rounded-xl border border-gray-400/50 px-4 py-3 outline-none focus:border-blue-600'
const small = 'rounded-lg border border-gray-400/50 px-3 py-1.5 text-sm'
const primary = 'rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white disabled:opacity-60'
const card = 'rise rounded-3xl bg-white p-5 shadow-lg shadow-ink/10'
const withProtocol = (v: string) =>
  /^[a-z][a-z0-9+.-]*:\/\//i.test(v.trim()) ? v.trim() : `https://${v.trim()}`
const clicksOf = (l: Item) => l.clicks[0]?.count ?? 0

export default function Dashboard() {
  const router = useRouter()
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [links, setLinks] = useState<Item[]>([])
  const [view, setView] = useState<View>('ringkasan')
  const [menu, setMenu] = useState(false)
  const [admin, setAdmin] = useState(false)
  const [url, setUrl] = useState('')
  const [alias, setAlias] = useState('')
  const [password, setPassword] = useState('')
  const [days, setDays] = useState(30)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('semua')
  const [sort, setSort] = useState('baru')
  const [limit, setLimit] = useState(20)
  const [open, setOpen] = useState('')
  const [editing, setEditing] = useState('')
  const [chosen, setChosen] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const token = session?.access_token

  useEffect(() => {
    const { data } = authClient().auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (session === null) router.replace('/login')
  }, [session, router])

  // Menu tersimpan di alamat (#link) agar tombol kembali berfungsi
  useEffect(() => {
    const read = () => {
      const found = MENU.find(([id]) => id === window.location.hash.slice(1))
      setView(found ? found[0] : 'ringkasan')
    }
    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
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
    if (!token) return
    load()
    // Menu Admin hanya muncul jika server mengizinkan
    fetch('/api/admin', { headers: { authorization: `Bearer ${token}` } })
      .then((res) => setAdmin(res.ok))
      .catch(() => setAdmin(false))
  }, [token, load])

  function go(next: View) {
    window.location.hash = next
    setView(next)
    setMenu(false)
    setMessage('')
  }

  async function run(action: () => Promise<unknown>, done: string) {
    setMessage('')
    setLoading(true)
    try {
      await action()
      setMessage(done)
      await load()
      return true
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Gagal, coba lagi')
      return false
    } finally {
      setLoading(false)
    }
  }

  async function create(e: FormEvent) {
    e.preventDefault()
    const ok = await run(async () => {
      await api('/api/links', 'POST', { url: withProtocol(url), alias, days, password })
      setUrl('')
      setAlias('')
      setPassword('')
    }, 'Link dibuat')
    if (ok) {
      window.location.hash = 'link'
      setView('link')
    }
  }

  const shortUrl = (code: string) => `${window.location.origin}/${code}`

  async function downloadQr(code: string) {
    const a = document.createElement('a')
    a.href = await QRCode.toDataURL(shortUrl(code), { width: 512, margin: 2 })
    a.download = `pixyurl-${code}.png`
    a.click()
  }

  if (!session) return <main className="p-10 text-center">Memuat...</main>

  const name: string = session.user.user_metadata?.username ?? session.user.user_metadata?.full_name ?? 'Pengguna'
  const statusOf = (l: Item) =>
    l.status === 'blocked' ? 'diblokir'
      : l.expires_at && new Date(l.expires_at) < new Date() ? 'kedaluwarsa'
        : l.status === 'active' ? 'aktif' : 'nonaktif'
  // Server sudah mengurutkan dari yang terbaru
  const shown = links.filter((l) =>
    (filter === 'semua' || statusOf(l) === filter) &&
    `${l.code} ${l.target_url}`.toLowerCase().includes(search.trim().toLowerCase()),
  )
  if (sort === 'lama') shown.reverse()
  if (sort === 'klik') shown.sort((a, b) => clicksOf(b) - clicksOf(a))
  const top = links.filter((l) => clicksOf(l) > 0).sort((a, b) => clicksOf(b) - clicksOf(a)).slice(0, 5)
  const item = 'w-full rounded-xl px-4 py-3 text-left text-sm font-semibold'

  return (
    <div className="min-h-screen md:flex">
      {menu && <div aria-hidden="true" onClick={() => setMenu(false)} className="fixed inset-0 z-10 bg-ink/60 md:hidden" />}

      <aside className={`${menu ? 'flex' : 'hidden'} fixed inset-y-0 left-0 z-20 w-72 flex-col gap-1 overflow-y-auto bg-ink p-4 text-white md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0`}>
        <div className="mb-4 flex items-center justify-between">
          <Link href="/" aria-label="Beranda PixyURL"><Logo /></Link>
          <button onClick={() => setMenu(false)} aria-label="Tutup menu" className="h-11 w-11 text-2xl md:hidden"><Icon name="xmark" /></button>
        </div>
        <nav className="flex flex-col gap-1">
          {GROUPS.map(([group, ids]) => (
            <div key={group} className="flex flex-col gap-1">
              <p className="px-4 pt-3 text-xs font-semibold uppercase tracking-wider text-lime/80">{group}</p>
              {MENU.filter(([id]) => ids.includes(id)).map(([id, label]) => (
                <button key={id} onClick={() => go(id)} aria-current={view === id ? 'page' : undefined}
                  className={`${item} ${view === id ? 'bg-blue-600' : 'hover:bg-white/10'}`}><Icon name={MENU_ICON[id]} className="fa-fw mr-3" />{label}</button>
              ))}
            </div>
          ))}
          {admin && <Link href="/admin" className={`${item} text-lime hover:bg-white/10`}><Icon name="user-shield" className="mr-1.5" />Admin</Link>}
        </nav>
        <div className="mt-auto border-t border-white/20 pt-3">
          <p className="truncate px-4 text-xs opacity-70">{session.user.email}</p>
          <button onClick={() => { setLinks([]); authClient().auth.signOut() }} className={`${item} hover:bg-white/10`}><Icon name="right-from-bracket" className="mr-1.5" />Keluar</button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
      <DashHeader links={links} name={name} onProfile={() => go('pengaturan')}
        onLink={(code) => { setSearch(code); setFilter('semua'); go('link') }}
        logo={<Link href="/" aria-label="Beranda PixyURL"><Logo /></Link>} />
      <main className="mx-auto flex w-full min-w-0 max-w-2xl flex-col gap-4 px-4 pb-28 pt-6 md:pb-8">
        <h1 className="text-3xl font-bold">{MENU.find(([id]) => id === view)![1]}</h1>
        {message && <p role="status" className="rounded-xl bg-white p-3 text-center text-sm">{message}</p>}

        {view === 'ringkasan' && (
          <>
            <p className="text-sm">Halo, {name}.</p>
            <div className="grid grid-cols-2 gap-3">
              <section className="rise rounded-3xl bg-ink p-5 text-white">
                <p className="text-sm">Total klik</p>
                <p className="text-4xl font-bold text-lime">{links.reduce((n, l) => n + clicksOf(l), 0)}</p>
              </section>
              <section className="rise rounded-3xl bg-blue-600 p-5 text-white">
                <p className="text-sm">Jumlah link</p>
                <p className="text-4xl font-bold">{links.length}</p>
              </section>
            </div>
            <section className={card}><Stats token={session.access_token} version={links} /></section>
            <section className={`${card} flex flex-col gap-2 text-sm`}>
              <h2 className="text-lg font-bold"><Icon name="trophy" className="mr-2 text-blue-600" />Link terpopuler</h2>
              {top.length === 0 && <p className="opacity-60">Belum ada klik.</p>}
              {top.map((l) => (
                <button key={l.id} onClick={() => { setSearch(l.code); setFilter('semua'); go('link') }} className="flex justify-between gap-3 py-2 text-left">
                  <span className="truncate font-semibold text-blue-600">/{l.code}</span>
                  <span className="shrink-0">{clicksOf(l)} klik</span>
                </button>
              ))}
            </section>
            <button onClick={() => go('buat')} className={primary}><Icon name="plus" className="mr-2" />Buat link baru</button>
          </>
        )}

        {view === 'buat' && (
          <form onSubmit={create} className={`${card} flex flex-col gap-3`}>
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
            <button disabled={loading} className={primary}><Icon name="scissors" className="mr-1.5" />{loading ? 'Memproses...' : 'Buat link'}</button>
          </form>
        )}

        {view === 'link' && (
          <>
            <input aria-label="Cari link" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari link..." className={field} />
            <div className="grid grid-cols-2 gap-2">
              <select aria-label="Filter status" value={filter} onChange={(e) => { setFilter(e.target.value); setLimit(20) }} className={field}>
                <option value="semua">Semua status</option>
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
                <option value="kedaluwarsa">Kedaluwarsa</option>
                <option value="diblokir">Diblokir</option>
              </select>
              <select aria-label="Urutkan" value={sort} onChange={(e) => setSort(e.target.value)} className={field}>
                <option value="baru">Terbaru</option>
                <option value="lama">Terlama</option>
                <option value="klik">Klik terbanyak</option>
              </select>
            </div>
            <p className="text-xs opacity-60">{shown.length} dari {links.length} link</p>
            {shown.length === 0 && <p className="text-center text-sm opacity-60">Tidak ada link.</p>}
            {shown.slice(0, limit).map((l) => {
              const locked = Array.isArray(l.link_secrets) ? l.link_secrets.length > 0 : !!l.link_secrets
              const expired = !!l.expires_at && new Date(l.expires_at) < new Date()
              return (
                <article key={l.id} className={`${card} flex flex-col gap-2`}>
                  <a href={shortUrl(l.code)} target="_blank" rel="noreferrer" className="break-all text-lg font-bold text-blue-600">/{l.code}</a>
                  <p className="truncate text-xs opacity-60">{l.target_url}</p>
                  <p className="text-xs">
                    {clicksOf(l)} klik · {l.status === 'blocked' ? 'Diblokir' : expired ? 'Kedaluwarsa' : l.status === 'active' ? 'Aktif' : 'Nonaktif'} ·{' '}
                    {l.expires_at ? `sampai ${new Date(l.expires_at).toLocaleDateString('id-ID')}` : 'tanpa batas'}
                    {locked ? ' · dikunci' : ''}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    <button className={small} onClick={() => navigator.clipboard.writeText(shortUrl(l.code)).then(() => setMessage('Tersalin'))}><Icon name="copy" className="mr-1.5" />Salin</button>
                    <button className={small} onClick={() => downloadQr(l.code)}><Icon name="qrcode" className="mr-1.5" />QR</button>
                    <button className={small} aria-expanded={open === l.id} onClick={() => setOpen(open === l.id ? '' : l.id)}><Icon name="circle-info" className="mr-1.5" />Detail</button>
                    {l.status !== 'blocked' && (
                      <>
                        <button className={small} aria-expanded={editing === l.id} onClick={() => setEditing(editing === l.id ? '' : l.id)}><Icon name="pen" className="mr-1.5" />Edit</button>
                        <button className={small} disabled={loading} onClick={() =>
                          run(() => api('/api/my-links', 'PATCH', { id: l.id, active: l.status !== 'active' }), 'Status diubah')
                        }><Icon name="power-off" className="mr-1.5" />{l.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}</button>
                        <button className={`${small} text-red-500`} disabled={loading} onClick={() => {
                          if (window.confirm(`Hapus /${l.code}? Data kliknya ikut terhapus.`))
                            run(() => api(`/api/my-links?id=${l.id}`, 'DELETE'), 'Link dihapus')
                        }}><Icon name="trash" className="mr-1.5" />Hapus</button>
                      </>
                    )}
                  </div>
                  {expired && l.status !== 'blocked' && (
                    <button className={small} disabled={loading} onClick={() =>
                      run(() => api('/api/my-links', 'PATCH', { id: l.id, extend: true }), 'Diperpanjang 30 hari')
                    }><Icon name="clock-rotate-left" className="mr-1.5" />Perpanjang 30 hari</button>
                  )}
                  {editing === l.id && l.status !== 'blocked' && (
                    <EditLink url={l.target_url} locked={locked} loading={loading} onCancel={() => setEditing('')}
                      onSave={(changes) => run(async () => {
                        for (const body of changes) await api('/api/my-links', 'PATCH', { id: l.id, ...body })
                        setEditing('')
                      }, 'Perubahan disimpan')} />
                  )}
                  {open === l.id && (
                    <div className="flex flex-col gap-3 border-t border-gray-400/30 pt-3">
                      <Stats token={session.access_token} linkId={l.id} version={links} />
                    </div>
                  )}
                </article>
              )
            })}
            {shown.length > limit && (
              <button onClick={() => setLimit(limit + 20)} className={primary}>Tampilkan lebih banyak</button>
            )}
          </>
        )}

        {view === 'statistik' && (
          <section className={`${card} flex flex-col gap-3`}>
            <select aria-label="Pilih link" value={chosen} onChange={(e) => setChosen(e.target.value)} className={field}>
              <option value="">Semua link</option>
              {links.map((l) => (
                <option key={l.id} value={l.id}>/{l.code}</option>
              ))}
            </select>
            <Stats token={session.access_token} linkId={chosen || undefined} version={links} />
          </section>
        )}

        {view === 'statistik' && <Activity key={chosen} token={session.access_token} linkId={chosen} version={links} />}

        {view === 'qr' && <QrStudio codes={links.map((l) => l.code)} />}

        {view === 'api' && <ApiPanel token={session.access_token} />}

        {view === 'pengaturan' && <Settings session={session} />}
      </main>
      </div>

      <nav aria-label="Navigasi cepat" className="fixed inset-x-0 bottom-0 z-[5] grid grid-cols-5 border-t border-gray-400/30 bg-white pb-[env(safe-area-inset-bottom)] text-xs md:hidden">
        {([['ringkasan', 'house', 'Beranda'], ['link', 'link', 'Link'], ['buat', 'circle-plus', 'Buat'], ['statistik', 'chart-column', 'Statistik']] as const).map(([id, icon, label]) => (
          <button key={id} onClick={() => go(id)} aria-current={view === id ? 'page' : undefined} className={`flex flex-col items-center gap-1 py-2.5 ${view === id ? 'font-bold text-blue-600' : ''}`}>
            <Icon name={icon} className="text-lg" />{label}
          </button>
        ))}
        <button onClick={() => setMenu(true)} className="flex flex-col items-center gap-1 py-2.5"><Icon name="bars" className="text-lg" />Menu</button>
      </nav>
    </div>
  )
}

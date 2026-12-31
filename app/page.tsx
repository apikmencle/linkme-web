'use client'

import { Icon } from '../lib/icon'
import Link from 'next/link'
import { FormEvent, useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { authClient } from '../lib/auth-client'
import { Turnstile } from '../lib/turnstile-widget'

type Result = { code: string; shortUrl: string; expiresAt: string; qr: string }

export default function Home() {
  const [url, setUrl] = useState('')
  const [token, setToken] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [access, setAccess] = useState<string | null | undefined>(undefined)
  const [left, setLeft] = useState<number | null>(null)
  const guestEmpty = access === null && left === 0

  useEffect(() => {
    const { data } = authClient().auth.onAuthStateChange((_e, s) => setAccess(s?.access_token ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (access !== null) return
    fetch('/api/links')
      .then((res) => res.json())
      .then((d) => setLeft(d.remaining))
      .catch(() => {})
  }, [access])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setResult(null)
    setCopied(false)
    setLoading(true)

    // Tambahkan https:// kalau pengguna tidak mengetiknya
    const value = url.trim()
    const full = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`

    try {
      const res = await fetch('/api/links', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          // Pengguna yang sudah masuk memakai kuota akunnya, bukan kuota tamu
          ...(access ? { authorization: `Bearer ${access}` } : {}),
        },
        body: JSON.stringify({ url: full, token }),
      })
      const data = await res.json()
      if (res.status === 429 && !access) setLeft(0)
      if (!res.ok) throw new Error(data.error)
      if (!access) setLeft(data.remaining)
      const qr = await QRCode.toDataURL(data.shortUrl, { width: 512, margin: 2 })
      setResult({ ...data, qr })
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Gagal, coba lagi')
    } finally {
      setToken('')
      window.turnstile?.reset()
      setLoading(false)
    }
  }

  async function copy() {
    if (!result) return
    try {
      await navigator.clipboard.writeText(result.shortUrl)
      setCopied(true)
    } catch {
      setError('Tidak bisa menyalin otomatis, tekan lama pada link')
    }
  }

  async function paste() {
    setError('')
    try {
      setUrl((await navigator.clipboard.readText()).trim())
    } catch {
      setError('Tidak bisa menempel otomatis, tekan lama di kolom link')
    }
  }

  async function share() {
    if (!result) return
    if (!navigator.share) return copy()
    // Dibatalkan pengguna = bukan error
    await navigator.share({ url: result.shortUrl }).catch(() => {})
  }

  function again() {
    setResult(null)
    setUrl('')
    setError('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const compare = [
    ['Jumlah link', '3 total', '50 per hari'],
    ['Masa berlaku', '30 hari', '7 hari sampai tanpa batas'],
    ['Alias sendiri', '—', '✓'],
    ['Password link', '—', '✓'],
    ['Statistik klik', '—', '✓'],
    ['QR code', '✓', '✓'],
  ]

  const promo = 'Alias sendiri • QR code • Hitung klik • Dicek dengan Google Safe Browsing •'
  const features = [
    ['Alias dan password', 'Masuk, lalu pakai nama sendiri, misalnya /promo-saya, dan kunci dengan password.', 'bg-[#7a3cf0] text-white', 'lock'],
    ['Pantau setiap klik', 'Lihat jumlah, sumber, negara, dan perangkat dari dashboard Anda.', 'bg-ink text-white', 'chart-column'],
    ['Diperiksa sebelum dibuat', 'Alamat tujuan dicek dengan Google Safe Browsing.', 'bg-[#ff6b57] text-ink', 'shield-halved'],
  ]

  return (
    <main className="overflow-hidden">
      <section className="relative bg-blue-600 px-5 pb-24 pt-8 text-white">
        <div aria-hidden="true" className="float absolute -right-7 top-2 h-24 w-24 rounded-3xl border-[14px] border-[#5b82ff]" />
        <div className="rise relative mx-auto max-w-md">
          <h1 className="text-5xl font-bold leading-none tracking-tight">
            Link panjang?<br /><span className="text-lime">Jadi ringkas.</span>
          </h1>
          <p className="mt-4 max-w-72 leading-relaxed">Pendekkan, bagikan, dan buat QR code dalam satu langkah.</p>
        </div>
      </section>

      <div className="relative mx-auto -mt-16 flex max-w-md flex-col gap-4 px-4">
        {guestEmpty ? (
          <section className="rise flex flex-col gap-3 rounded-3xl bg-white p-6 text-center shadow-xl shadow-ink/15">
            <h2 className="text-xl font-bold">Link gratis sudah habis</h2>
            <p className="text-sm opacity-70">Daftar atau masuk untuk terus memendekkan link.</p>
            <Link href="/signup" className="rounded-2xl bg-lime px-4 py-3 font-bold text-ink"><Icon name="user-plus" className="mr-2" />Daftar gratis</Link>
            <Link href="/login" className="rounded-2xl bg-ink px-4 py-3 font-bold text-white"><Icon name="right-to-bracket" className="mr-2" />Masuk</Link>
          </section>
        ) : (
        <form onSubmit={submit} className="rise flex flex-col gap-3 rounded-3xl bg-white p-5 shadow-xl shadow-ink/15">
          <label htmlFor="url" className="text-sm font-semibold"><Icon name="link" className="mr-2" />Tempel link Anda</label>
          <div className="flex gap-2">
          <input id="url" type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" required
            value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..."
            className="w-full min-w-0 rounded-2xl border-2 border-[#d5dcf5] px-4 py-3 outline-none focus:border-blue-600" />
            <button type="button" onClick={paste} className="shrink-0 rounded-2xl border-2 border-[#d5dcf5] px-4 text-sm font-semibold"><Icon name="paste" className="mr-2" />Tempel</button>
          </div>
          <Turnstile onToken={setToken} />
          <button disabled={loading || !token} className="rounded-2xl bg-ink px-4 py-4 text-lg font-bold text-white transition active:scale-95 disabled:opacity-60">
            <Icon name="scissors" className="mr-2" />{loading ? 'Memproses...' : 'Pendekkan sekarang'}
          </button>
          <p className="text-center text-xs opacity-70">
            {access
              ? 'Link tersimpan di dashboard Anda, berlaku 30 hari'
              : left === null
                ? '3 link gratis tanpa akun, berlaku 30 hari'
                : `Sisa link gratis: ${left} dari 3, berlaku 30 hari`}
          </p>
        </form>
        )}

        {error && <p role="alert" className="rounded-2xl bg-white p-4 text-center text-sm text-red-600">{error}</p>}

        {result && (
          <section className="rise flex flex-col items-center gap-3 rounded-3xl bg-white p-5 shadow-lg shadow-ink/10">
            <a href={result.shortUrl} target="_blank" rel="noreferrer" className="break-all text-center text-lg font-bold text-blue-600">
              {result.shortUrl.replace(/^https?:\/\//, '')}
            </a>
            <button onClick={copy} className="w-full rounded-2xl bg-lime px-4 py-3 font-semibold">
              <Icon name="copy" className="mr-2" />{copied ? 'Tersalin' : 'Salin link'}
            </button>
            <div className="grid w-full grid-cols-2 gap-2">
              <a href={`https://wa.me/?text=${encodeURIComponent(result.shortUrl)}`} target="_blank" rel="noreferrer"
                className="rounded-2xl bg-ink px-4 py-3 text-center font-semibold text-white"><Icon brand name="whatsapp" className="mr-2" />WhatsApp</a>
              <button onClick={share} className="rounded-2xl bg-blue-600 px-4 py-3 font-semibold text-white"><Icon name="share-nodes" className="mr-2" />Bagikan</button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={result.qr} alt="QR code link pendek" width={192} height={192} className="rounded-lg" />
            <a href={result.qr} download={`pixyurl-${result.code}.png`} className="text-sm underline"><Icon name="download" className="mr-2" />Unduh QR code</a>
            <p className="text-xs opacity-70">
              Berlaku sampai {new Date(result.expiresAt).toLocaleDateString('id-ID', { dateStyle: 'long' })}
            </p>
            <button onClick={again} className="text-sm font-semibold text-blue-600 underline"><Icon name="rotate-right" className="mr-2" />Buat link lagi</button>
          </section>
        )}
      </div>

      <div className="mt-8 overflow-hidden whitespace-nowrap bg-lime py-3 font-bold">
        <div className="slide inline-flex">
          <span className="pr-6">{promo}</span>
          <span aria-hidden="true" className="pr-6">{promo}</span>
        </div>
      </div>

      <section className="mx-auto flex max-w-md flex-col gap-4 px-5 pt-8">
        <h2 className="text-3xl font-bold leading-tight">Lebih dari sekadar pendek</h2>
        {features.map(([title, text, color, icon]) => (
          <article key={title} className={`reveal rounded-3xl p-6 ${color}`}>
            <Icon name={icon} className="bob mb-3 text-3xl" />
            <h3 className="text-xl font-bold">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed">{text}</p>
          </article>
        ))}
      </section>

      {access === null && (
        <section className="mx-auto flex max-w-md flex-col gap-4 px-5 pt-10">
          <h2 className="text-3xl font-bold leading-tight">Tamu atau akun gratis?</h2>
          <div className="rounded-3xl bg-white p-4 shadow-lg shadow-ink/10">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  <th className="py-2"><span className="sr-only">Fitur</span></th>
                  <th className="px-2 py-2">Tamu</th>
                  <th className="px-2 py-2 text-blue-600">Akun gratis</th>
                </tr>
              </thead>
              <tbody>
                {compare.map(([name, guest, member]) => (
                  <tr key={name} className="border-t border-[#d5dcf5]">
                    <th scope="row" className="py-3 font-semibold">{name}</th>
                    <td className="px-2 py-3">{guest}</td>
                    <td className="px-2 py-3 font-semibold">{member}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Link href="/signup" className="rounded-2xl bg-ink px-4 py-4 text-center text-lg font-bold text-white"><Icon name="user-plus" className="mr-2" />Daftar gratis</Link>
        </section>
      )}

      <section className="mx-auto flex max-w-md flex-col gap-3 px-5 pt-10">
        <h2 className="text-3xl font-bold leading-tight">Cara kerja</h2>
        {[['paste', 'Tempel link panjang Anda'], ['scissors', 'Tekan Pendekkan'], ['share-nodes', 'Salin atau bagikan']].map(([icon, text], n) => (
          <p key={icon} className="flex items-center gap-4 rounded-2xl bg-white p-4 font-semibold shadow-lg shadow-ink/10">
            <Icon name={icon} className="fa-fw text-2xl text-blue-600" />{n + 1}. {text}
          </p>
        ))}
      </section>

      <section className="mx-auto flex max-w-md flex-col gap-3 px-5 pt-10">
        <h2 className="text-3xl font-bold leading-tight">Pertanyaan umum</h2>
        {[
          ['Apakah gratis?', 'Ya. Tamu mendapat 3 link, akun gratis 50 link per hari.'],
          ['Berapa lama link aktif?', 'Link tamu 30 hari. Dengan akun, bisa 7 hari, 30 hari, 1 tahun, atau tanpa batas.'],
          ['Link apa yang dilarang?', 'Phishing, penipuan, malware, spam, dan konten ilegal.'],
          ['Bagaimana melaporkan link?', 'Buka menu Lapor link di bagian bawah halaman.'],
        ].map(([q, a]) => (
          <details key={q} className="rounded-2xl bg-white p-4 shadow-lg shadow-ink/10">
            <summary className="cursor-pointer font-semibold"><Icon name="circle-question" className="mr-2 text-blue-600" />{q}</summary>
            <p className="mt-2 text-sm leading-relaxed">{a}</p>
          </details>
        ))}
      </section>
    </main>
  )
}

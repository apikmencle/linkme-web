'use client'

import { FormEvent, useState } from 'react'
import QRCode from 'qrcode'
import { Turnstile } from '../lib/turnstile-widget'

type Result = { code: string; shortUrl: string; expiresAt: string; qr: string }

export default function Home() {
  const [url, setUrl] = useState('')
  const [token, setToken] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)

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
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: full, token }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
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

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-5 py-10">
      <header className="text-center">
        <h1 className="text-4xl font-bold tracking-tight">
          Link<span className="text-blue-600">Me</span>
        </h1>
        <p className="mt-2 text-sm opacity-70">Pendekkan link panjang dalam satu langkah.</p>
      </header>

      <form onSubmit={submit} className="flex flex-col gap-3">
        <label htmlFor="url" className="sr-only">Link panjang</label>
        <input
          id="url"
          type="text"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          required
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Tempel link di sini"
          className="w-full rounded-xl border border-gray-400/50 bg-transparent px-4 py-3 outline-none focus:border-blue-600"
        />
        <Turnstile onToken={setToken} />
        <button
          disabled={loading || !token}
          className="rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white disabled:opacity-60"
        >
          {loading ? 'Memproses...' : 'Pendekkan'}
        </button>
      </form>

      {error && <p role="alert" className="text-center text-sm text-red-500">{error}</p>}

      {result && (
        <section className="flex flex-col items-center gap-3 rounded-2xl border border-gray-400/40 p-5">
          <a href={result.shortUrl} target="_blank" rel="noreferrer" className="break-all text-center text-base font-semibold text-blue-600">
            {result.shortUrl}
          </a>
          <button onClick={copy} className="w-full rounded-xl border border-blue-600 px-4 py-2 font-medium">
            {copied ? 'Tersalin' : 'Salin link'}
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={result.qr} alt="QR code link pendek" width={192} height={192} className="rounded-lg" />
          <a href={result.qr} download={`linkme-${result.code}.png`} className="text-sm underline">
            Unduh QR code
          </a>
          <p className="text-xs opacity-60">
            Berlaku sampai {new Date(result.expiresAt).toLocaleDateString('id-ID', { dateStyle: 'long' })}
          </p>
        </section>
      )}

      <p className="text-center text-xs opacity-60">Tamu: 5 link per hari, berlaku 30 hari.</p>
      <a href="/dashboard" className="text-center text-sm font-medium text-blue-600">Masuk / Dashboard</a>
      <a href="/report" className="text-center text-xs underline opacity-60">Lapor link berbahaya</a>
      <p className="text-center text-xs opacity-60">
        <a href="/terms" className="underline">Ketentuan</a> · <a href="/privacy" className="underline">Privasi</a>
      </p>
    </main>
  )
}

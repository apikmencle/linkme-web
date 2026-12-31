'use client'

import { Icon } from '../../lib/icon'
import { FormEvent, useState } from 'react'
import { Turnstile } from '../../lib/turnstile-widget'

const field =
  'w-full rounded-xl border border-gray-400/50 bg-transparent px-4 py-3 outline-none focus:border-blue-600'

export default function Report() {
  const [link, setLink] = useState('')
  const [reason, setReason] = useState('')
  const [token, setToken] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setMessage('')
    setLoading(true)
    // Terima link lengkap atau kodenya saja
    const code = link.trim().split(/[?#]/)[0].replace(/\/+$/, '').split('/').pop()
    try {
      const res = await fetch('/api/report', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code, reason, token }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setLink('')
      setReason('')
      setMessage('Laporan terkirim. Terima kasih.')
    } catch (err) {
      setMessage(err instanceof Error && err.message ? err.message : 'Gagal, coba lagi')
    } finally {
      setToken('')
      window.turnstile?.reset()
      setLoading(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col justify-center gap-4 px-5 py-10">
      <h1 className="text-center text-2xl font-bold"><Icon name="flag" className="mr-2" />Lapor link</h1>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <input
          required
          aria-label="Link pendek"
          autoCapitalize="none"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="Link pendek yang dilaporkan"
          className={field}
        />
        <textarea
          required
          aria-label="Alasan"
          minLength={3}
          maxLength={500}
          rows={4}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Alasan, misalnya penipuan"
          className={field}
        />
        <Turnstile onToken={setToken} />
        <button
          disabled={loading || !token}
          className="rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white disabled:opacity-60"
        >
          <Icon name="paper-plane" className="mr-2" />{loading ? 'Mengirim...' : 'Kirim laporan'}
        </button>
      </form>
      {message && <p role="status" className="text-center text-sm">{message}</p>}
      <a href="/" className="text-center text-sm underline"><Icon name="arrow-left" className="mr-2" />Kembali ke beranda</a>
    </main>
  )
}

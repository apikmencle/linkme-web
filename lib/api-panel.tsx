'use client'

import { useEffect, useState } from 'react'
import { button } from './email-form'
import { Icon } from './icon'

type Info = { hint: string; created_at: string; last_used_at: string | null } | null

const card = 'rise flex flex-col gap-3 rounded-3xl bg-white p-5 text-sm shadow-lg shadow-ink/10'
const date = (v: string) => new Date(v).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })

export function ApiPanel({ token }: { token: string }) {
  const [info, setInfo] = useState<Info>(null)
  const [key, setKey] = useState('')
  const [message, setMessage] = useState('')
  const [version, setVersion] = useState(0)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetch('/api/keys', { headers: { authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((d) => setInfo(d.info))
      .catch(() => setMessage('Gagal memuat data API'))
  }, [token, version])

  async function change(method: 'POST' | 'DELETE', question: string) {
    if (info && !window.confirm(question)) return
    setLoading(true)
    setMessage('')
    try {
      const res = await fetch('/api/keys', { method, headers: { authorization: `Bearer ${token}` } })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setKey(data.key ?? '')
      setVersion((n) => n + 1)
    } catch {
      setMessage('Gagal, coba lagi')
    }
    setLoading(false)
  }

  const example = `curl -X POST https://pixyurl.my.id/api/links \\
  -H "Authorization: Bearer API_KEY_ANDA" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com","days":30}'`

  return (
    <>
      <section className={card}>
        <h2 className="text-lg font-bold"><Icon name="key" className="mr-2 text-blue-600" />API key</h2>
        {info ? (
          <p>Aktif: <code>{info.hint}…</code><br />Dibuat {date(info.created_at)}<br />Terakhir dipakai: {info.last_used_at ? date(info.last_used_at) : 'belum pernah'}</p>
        ) : <p>Belum ada API key.</p>}
        {key && (
          <>
            <p className="font-semibold text-red-600">Salin sekarang. Key ini tidak akan ditampilkan lagi.</p>
            <code className="break-all rounded-xl bg-paper p-3">{key}</code>
            <button className={button} onClick={() => navigator.clipboard.writeText(key).then(() => setMessage('Tersalin'), () => setMessage('Tekan lama untuk menyalin'))}>
              <Icon name="copy" className="mr-2" />Salin key
            </button>
          </>
        )}
        <button disabled={loading} className={button} onClick={() => change('POST', 'Buat key baru? Key lama langsung tidak berlaku.')}>
          {info ? 'Ganti key' : 'Buat API key'}
        </button>
        {info && (
          <button disabled={loading} className="font-semibold text-red-600" onClick={() => change('DELETE', 'Cabut API key?')}>Cabut key</button>
        )}
        {message && <p role="status">{message}</p>}
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold"><Icon name="code" className="mr-2 text-blue-600" />Cara pakai</h2>
        <pre className="overflow-x-auto rounded-xl bg-ink p-4 text-xs text-white">{example}</pre>
        <p>Isian: <code>url</code> (wajib), <code>alias</code>, <code>password</code>, dan <code>days</code> (7, 30, 365, atau 0 untuk tanpa batas).</p>
        <p>Hasil: <code>code</code>, <code>shortUrl</code>, <code>expiresAt</code>. Batas 50 link per hari, digabung dengan dashboard.</p>
        <p className="opacity-70">Simpan key di server, jangan di kode aplikasi yang bisa dilihat orang.</p>
      </section>
    </>
  )
}

'use client'

import { FormEvent, useState } from 'react'
import Link from 'next/link'
import type { Session } from '@supabase/supabase-js'
import { authClient } from './auth-client'
import { button, input } from './email-form'
import { Icon } from './icon'
import { useCaptcha } from './use-captcha'

const card = 'flex flex-col gap-3 rounded-3xl bg-white p-5 text-sm shadow-lg shadow-ink/10'

export function Settings({ session }: { session: Session }) {
  const { user } = session
  const hasPassword = (user.app_metadata.providers ?? []).includes('email')
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [username, setUsername] = useState<string>(user.user_metadata?.username ?? '')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const captcha = useCaptcha()

  async function run(action: () => Promise<string>) {
    setLoading(true)
    setMessage('')
    try {
      setMessage(await action())
    } catch {
      setMessage('Gagal, periksa koneksi lalu coba lagi')
    }
    setLoading(false)
  }

  function savePassword(e: FormEvent) {
    e.preventDefault()
    run(async () => {
      const auth = authClient().auth
      if (hasPassword) {
        const check = await auth.signInWithPassword({ email: user.email!, password: current, options: { captchaToken: captcha.token } })
        captcha.reset()
        if (check.error) return check.error.code === 'captcha_failed' ? 'Verifikasi anti-bot gagal, coba lagi' : 'Password lama salah'
      }
      const { error } = await auth.updateUser({ password: next })
      if (error) return 'Password gagal disimpan, gunakan password lain atau masuk ulang'
      setCurrent('')
      setNext('')
      return 'Password disimpan'
    })
  }

  function saveUsername(e: FormEvent) {
    e.preventDefault()
    run(async () => {
      const { error } = await authClient().auth.updateUser({ data: { username } })
      return error ? 'Username gagal disimpan' : 'Username disimpan'
    })
  }

  function removeAccount(e: FormEvent) {
    e.preventDefault()
    run(async () => {
      const res = await fetch('/api/account', {
        method: 'DELETE',
        headers: { authorization: `Bearer ${session.access_token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ confirm }),
      })
      const data = await res.json()
      if (!res.ok) return data.error
      await authClient().auth.signOut({ scope: 'local' })
      return 'Akun dihapus'
    })
  }

  return (
    <>
      {message && <p role="status" className="rounded-xl bg-white p-3 text-center text-sm font-semibold">{message}</p>}
      <section className={card}>
        <h2 className="text-lg font-bold"><Icon name="circle-user" className="mr-2 text-blue-600" />Akun</h2>
        <p className="break-all">{user.email}</p>
        <p>Batas: 50 link per hari</p>
        <Link href="/privacy" className="text-blue-600 underline">Kebijakan privasi</Link>
      </section>

      <form onSubmit={saveUsername} className={card}>
        <h2 className="text-lg font-bold"><Icon name="id-badge" className="mr-2 text-blue-600" />Username</h2>
        <input required pattern="[A-Za-z0-9_.]{3,20}" title="3-20 huruf, angka, titik, atau garis bawah" autoCapitalize="none" value={username}
          onChange={(e) => setUsername(e.target.value)} placeholder="Username" aria-label="Username" className={input} />
        <p className="opacity-60">Nama tampilan di dashboard Anda.</p>
        <button disabled={loading} className={button}>Simpan username</button>
      </form>

      <form onSubmit={savePassword} className={card}>
        <h2 className="text-lg font-bold"><Icon name="key" className="mr-2 text-blue-600" />{hasPassword ? 'Ganti password' : 'Buat password'}</h2>
        {hasPassword && (
          <input type="password" required value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="Password lama" aria-label="Password lama" autoComplete="current-password" className={input} />
        )}
        <input type="password" required minLength={8} maxLength={72} value={next} onChange={(e) => setNext(e.target.value)} placeholder="Password baru (minimal 8)" aria-label="Password baru" autoComplete="new-password" className={input} />
        {hasPassword && captcha.widget}
        <button disabled={loading || (hasPassword && !captcha.token)} className={button}>Simpan password</button>
      </form>

      <section className={card}>
        <h2 className="text-lg font-bold"><Icon name="mobile-screen" className="mr-2 text-blue-600" />Perangkat lain</h2>
        <button disabled={loading} className={button} onClick={() => run(async () => {
          const { error } = await authClient().auth.signOut({ scope: 'others' })
          return error ? 'Gagal, coba lagi' : 'Perangkat lain sudah dikeluarkan'
        })}>Keluar dari perangkat lain</button>
      </section>

      <form onSubmit={removeAccount} className={card + ' border-2 border-red-300'}>
        <h2 className="text-lg font-bold text-red-600"><Icon name="triangle-exclamation" className="mr-2" />Hapus akun</h2>
        <p>Semua link dan statistik ikut terhapus dan tidak bisa dikembalikan.</p>
        <input value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Ketik HAPUS" aria-label="Konfirmasi hapus akun" autoCapitalize="characters" className={input} />
        <button disabled={loading || confirm !== 'HAPUS'} className="rounded-2xl bg-red-600 px-4 py-3.5 font-bold text-white disabled:opacity-50">Hapus akun saya</button>
      </form>
    </>
  )
}

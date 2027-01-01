'use client'

import { FormEvent, useEffect, useState } from 'react'
import Link from 'next/link'
import { authClient } from '../../lib/auth-client'
import { button, input } from '../../lib/email-form'
import { Icon } from '../../lib/icon'
import { useCaptcha } from '../../lib/use-captcha'

export default function ResetPassword() {
  // true = datang dari link di email (atau sudah masuk), boleh membuat password baru
  const [session, setSession] = useState(false)
  const [value, setValue] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const captcha = useCaptcha()

  useEffect(() => {
    const { data } = authClient().auth.onAuthStateChange((_e, s) => {
      setSession(!!s)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    const auth = authClient().auth
    const { error } = session
      ? await auth.updateUser({ password: value })
      : await auth.resetPasswordForEmail(value, { redirectTo: location.origin + '/reset-password', captchaToken: captcha.token })
    if (!session) captcha.reset()
    setLoading(false)
    if (error) setMessage('Gagal, coba lagi beberapa saat')
    else setMessage(session ? 'Password berhasil disimpan' : 'Jika email terdaftar, link reset sudah dikirim. Buka di browser yang sama.')
    if (!error) setValue('')
  }

  return (
    <main className="flex min-h-[75vh] items-center justify-center px-4 py-10">
      <form onSubmit={submit} className="rise flex w-full max-w-sm flex-col gap-4 rounded-3xl bg-white p-6 text-center shadow-xl shadow-ink/10">
        <Icon name="key" className="text-4xl text-blue-600" />
        <h1 className="text-3xl font-bold">{session ? 'Password baru' : 'Lupa password'}</h1>
        <input key={session ? 'new' : 'email'} type={session ? 'password' : 'email'} required minLength={session ? 8 : undefined} maxLength={session ? 72 : 254}
          value={value} onChange={(e) => setValue(e.target.value)} placeholder={session ? 'Minimal 8 karakter' : 'Email akun Anda'}
          aria-label={session ? 'Password baru' : 'Email'} autoComplete={session ? 'new-password' : 'email'} className={input} />
        {!session && captcha.widget}
        <button disabled={loading || (!session && !captcha.token)} className={button}>{loading ? 'Memproses...' : session ? 'Simpan password' : 'Kirim link reset'}</button>
        {message && <p role="status" className="text-sm font-semibold">{message}</p>}
        <Link href={session ? '/dashboard' : '/login'} className="text-sm text-blue-600">{session ? 'Ke dashboard' : 'Kembali ke halaman masuk'}</Link>
      </form>
    </main>
  )
}

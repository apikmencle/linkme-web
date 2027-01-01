'use client'

import { FormEvent, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { authClient } from './auth-client'
import { Icon } from './icon'

export const input = 'w-full rounded-2xl border-2 border-[#d5dcf5] px-4 py-3 text-left outline-none focus:border-blue-600'
export const button = 'rounded-2xl bg-ink px-4 py-3.5 font-bold text-white disabled:opacity-50'

export function EmailForm({ signup, disabled, captcha }: { signup: boolean; disabled: boolean; captcha: { token: string; reset: () => void } }) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setInfo('')
    setLoading(true)
    const auth = authClient().auth
    const { data, error } = signup
      ? await auth.signUp({ email, password, options: { emailRedirectTo: location.origin + '/login', captchaToken: captcha.token } })
      : await auth.signInWithPassword({ email, password, options: { captchaToken: captcha.token } })
    captcha.reset()
    setLoading(false)
    if (error) {
      if (error.code === 'captcha_failed') setError('Verifikasi anti-bot gagal, coba lagi')
      else if (error.status === 429) setError('Terlalu banyak percobaan, coba lagi nanti')
      else if (error.code === 'email_not_confirmed') setError('Email belum dikonfirmasi, cek kotak masuk Anda')
      else if (error.code === 'weak_password') setError('Password terlalu lemah')
      else setError(signup ? 'Gagal mendaftar, coba lagi' : 'Email atau password salah')
    } else if (data.session) router.replace('/dashboard')
    else setInfo('Cek email Anda untuk konfirmasi. Jika sudah pernah daftar, silakan masuk.')
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" autoComplete="email" className={input} />
      <div className="relative">
        <input type={show ? 'text' : 'password'} required minLength={signup ? 8 : undefined} maxLength={72} value={password} onChange={(e) => setPassword(e.target.value)}
          placeholder={signup ? 'Password (minimal 8 karakter)' : 'Password'} aria-label="Password" autoComplete={signup ? 'new-password' : 'current-password'} className={input + ' pr-12'} />
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'} className="absolute inset-y-0 right-0 px-4">
          <Icon name={show ? 'eye-slash' : 'eye'} />
        </button>
      </div>
      {!signup && <Link href="/reset-password" className="self-end text-sm text-blue-600">Lupa password?</Link>}
      <button disabled={disabled || loading || !captcha.token} className={button}>
        <Icon name={signup ? 'user-plus' : 'right-to-bracket'} className="mr-2" />
        {loading ? 'Memproses...' : signup ? 'Daftar' : 'Masuk'}
      </button>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {info && <p role="status" className="text-sm font-semibold text-blue-600">{info}</p>}
    </form>
  )
}

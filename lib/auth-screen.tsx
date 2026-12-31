'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { authClient } from './auth-client'

export function AuthScreen({ mode }: { mode: 'login' | 'signup' }) {
  const router = useRouter()
  const [agree, setAgree] = useState(false)
  const [error, setError] = useState('')
  const signup = mode === 'signup'

  useEffect(() => {
    authClient().auth.getSession().then(({ data }) => {
      if (data.session) router.replace('/dashboard')
    })
  }, [router])

  async function google() {
    setError('')
    const { error } = await authClient().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/dashboard` },
    })
    if (error) setError('Gagal membuka Google, coba lagi')
  }

  return (
    <main className="flex min-h-[75vh] items-center justify-center px-4 py-10">
      <div className="rise flex w-full max-w-sm flex-col gap-4 rounded-3xl bg-white p-6 text-center shadow-xl shadow-ink/10">
        <h1 className="text-3xl font-bold">{signup ? 'Buat akun' : 'Selamat datang'}</h1>
        <p className="text-sm opacity-70">
          {signup ? 'Gratis. Dapatkan alias, password link, dan statistik.' : 'Masuk untuk mengelola link Anda.'}
        </p>
        {signup && (
          <label className="flex items-start gap-3 text-left text-sm">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 h-5 w-5" />
            <span>
              Saya menyetujui <Link href="/terms" className="underline">Ketentuan</Link> dan{' '}
              <Link href="/privacy" className="underline">Kebijakan Privasi</Link>
            </span>
          </label>
        )}
        <button onClick={google} disabled={signup && !agree} className="flex items-center justify-center gap-3 rounded-2xl bg-ink px-4 py-4 font-bold text-white disabled:opacity-50">
          <span aria-hidden="true" className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-sm text-ink">G</span>
          {signup ? 'Daftar dengan Google' : 'Masuk dengan Google'}
        </button>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <p className="text-sm">
          {signup ? 'Sudah punya akun? ' : 'Belum punya akun? '}
          <Link href={signup ? '/login' : '/signup'} className="font-semibold text-blue-600">{signup ? 'Masuk' : 'Daftar'}</Link>
        </p>
        {!signup && (
          <p className="text-xs opacity-60">
            Dengan masuk, Anda menyetujui <Link href="/terms" className="underline">Ketentuan</Link> dan{' '}
            <Link href="/privacy" className="underline">Privasi</Link>.
          </p>
        )}
      </div>
    </main>
  )
}

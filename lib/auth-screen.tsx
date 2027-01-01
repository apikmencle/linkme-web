'use client'

import { Icon } from './icon'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Script from 'next/script'
import { useEffect, useRef, useState } from 'react'
import { authClient } from './auth-client'
import { EmailForm } from './email-form'
import { useCaptcha } from './use-captcha'

type GoogleId = {
  initialize: (options: Record<string, unknown>) => void
  renderButton: (el: HTMLElement, options: Record<string, unknown>) => void
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } }
  }
}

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

  const box = useRef<HTMLDivElement>(null)
  const captcha = useCaptcha()
  // Callback Google dibuat sekali, jadi token terbaru dibaca lewat ref
  const captchaRef = useRef(captcha)
  useEffect(() => {
    captchaRef.current = captcha
  })

  // Tombol Google dirender di domain sendiri. Google menerima nonce yang di-hash,
  // Supabase menerima nonce aslinya.
  async function setupGoogle() {
    const nonce = crypto.randomUUID()
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce))
    const hashed = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
    const id = window.google?.accounts.id
    if (!id || !box.current) return

    id.initialize({
      client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
      nonce: hashed,
      callback: async ({ credential }: { credential: string }) => {
        setError('')
        const { error } = await authClient().auth.signInWithIdToken({ provider: 'google', token: credential, nonce, options: { captchaToken: captchaRef.current.token } })
        captchaRef.current.reset()
        if (error) setError('Gagal masuk dengan Google, coba lagi')
        else router.replace('/dashboard')
      },
    })
    box.current.replaceChildren()
    id.renderButton(box.current, {
      theme: 'filled_black',
      size: 'large',
      shape: 'pill',
      width: 280,
      locale: 'id',
      text: signup ? 'signup_with' : 'signin_with',
    })
  }

  return (
    <main className="flex min-h-[75vh] items-center justify-center px-4 py-10">
      <div className="rise flex w-full max-w-sm flex-col gap-4 rounded-3xl bg-white p-6 text-center shadow-xl shadow-ink/10">
        <Icon name={signup ? 'user-plus' : 'circle-user'} className="text-4xl text-blue-600" />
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
        <EmailForm signup={signup} disabled={signup && !agree} captcha={captcha} />
        {captcha.widget}
        <div className="flex items-center gap-3 text-xs opacity-60">
          <span className="h-px flex-1 bg-ink/30" />atau<span className="h-px flex-1 bg-ink/30" />
        </div>
        <Script src="https://accounts.google.com/gsi/client" onReady={() => void setupGoogle()} />
        {/* inert: tombol tidak bisa dipakai sebelum ketentuan disetujui */}
        <div inert={signup && !agree} className={signup && !agree ? 'opacity-50' : ''}>
          <div ref={box} className="flex min-h-[44px] justify-center" />
        </div>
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

'use client'

import { Icon } from './icon'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { authClient } from './auth-client'
import { Logo } from './logo'

const lime = 'rounded-full bg-lime px-5 py-2.5 text-sm font-semibold text-ink'

export function SiteHeader() {
  const path = usePathname()
  const [loggedIn, setLoggedIn] = useState(false)

  useEffect(() => {
    const { data } = authClient().auth.onAuthStateChange((_e, s) => setLoggedIn(!!s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (path === '/dashboard') return null
  return (
    <header className="flex items-center justify-between gap-2 bg-blue-600 px-4 py-3 text-white">
      <Link href="/" aria-label="Beranda PixyURL"><Logo /></Link>
      {loggedIn ? (
        <Link href="/dashboard" className={lime}><Icon name="gauge" className="mr-1.5" />Dashboard</Link>
      ) : (
        <nav className="flex items-center gap-1">
          <Link href="/login" className="px-3 py-2.5 text-sm font-semibold"><Icon name="right-to-bracket" className="mr-1.5" />Masuk</Link>
          <Link href="/signup" className={lime}><Icon name="user-plus" className="mr-1.5" />Daftar</Link>
        </nav>
      )}
    </header>
  )
}

const COLUMNS = [
  ['Produk', [['/', 'Pendekkan link', 'scissors'], ['/signup', 'Daftar gratis', 'user-plus'], ['/login', 'Masuk', 'right-to-bracket']]],
  ['Bantuan', [['/report', 'Lapor link', 'flag'], ['/terms', 'Ketentuan', 'file-lines'], ['/privacy', 'Privasi', 'shield-halved']]],
] as const

export function SiteFooter() {
  if (usePathname() === '/dashboard') return null
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL
  return (
    <footer className="mt-14 rounded-t-[2.5rem] bg-ink px-6 pb-8 pt-10 text-white">
      <div className="mx-auto flex max-w-3xl flex-col gap-8 md:flex-row md:justify-between">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-3 text-sm leading-relaxed opacity-70">Pendekkan, bagikan, dan pantau link Anda dengan mudah.</p>
          {email && (
            <a href={`mailto:${email}`} className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2.5 text-sm font-semibold">
              <Icon name="envelope" /> Hubungi kami
            </a>
          )}
        </div>
        <div className="grid grid-cols-2 gap-6 md:gap-16">
          {COLUMNS.map(([title, links]) => (
            <nav key={title} aria-label={title} className="flex flex-col gap-1">
              <p className="mb-2 font-semibold text-lime">{title}</p>
              {links.map(([href, label, icon]) => (
                <Link key={href} href={href} className="py-2 text-sm opacity-80 transition hover:translate-x-1 hover:opacity-100">
                  <Icon name={icon} className="fa-fw mr-2" />{label}
                </Link>
              ))}
            </nav>
          ))}
        </div>
      </div>
      <p className="mx-auto mt-8 max-w-3xl border-t border-white/15 pt-5 text-center text-xs opacity-60">
        © 2026 PixyURL. Dibuat di Indonesia.
      </p>
    </footer>
  )
}

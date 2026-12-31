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

export function SiteFooter() {
  if (usePathname() === '/dashboard') return null
  return (
    <footer className="flex justify-center gap-5 px-5 py-8 text-sm text-blue-600">
      <Link href="/report"><Icon name="flag" className="mr-1.5" />Lapor link</Link>
      <Link href="/terms"><Icon name="file-lines" className="mr-1.5" />Ketentuan</Link>
      <Link href="/privacy"><Icon name="shield-halved" className="mr-1.5" />Privasi</Link>
    </footer>
  )
}

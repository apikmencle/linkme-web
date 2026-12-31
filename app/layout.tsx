import type { Metadata } from 'next'
import { Inter, Space_Grotesk } from 'next/font/google'
import Link from 'next/link'
import { Logo } from '../lib/logo'
import './globals.css'

const body = Inter({ subsets: ['latin'], variable: '--font-body' })
const head = Space_Grotesk({ subsets: ['latin'], variable: '--font-head' })

export const metadata: Metadata = {
  title: 'PixyURL - Pendekkan Link',
  description: 'Layanan shortlink gratis dengan QR code',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${body.variable} ${head.variable}`}>
      <body>
        <header className="flex items-center justify-between bg-blue-600 px-5 py-3 text-white">
          <Link href="/" aria-label="Beranda PixyURL"><Logo /></Link>
          <Link href="/dashboard" className="rounded-full bg-lime px-5 py-2.5 text-sm font-semibold text-ink">Dashboard</Link>
        </header>
        {children}
        <footer className="flex justify-center gap-5 px-5 py-8 text-sm text-blue-600">
          <Link href="/report">Lapor link</Link>
          <Link href="/terms">Ketentuan</Link>
          <Link href="/privacy">Privasi</Link>
        </footer>
      </body>
    </html>
  )
}

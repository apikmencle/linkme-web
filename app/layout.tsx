import type { Metadata } from 'next'
import { Inter, Space_Grotesk } from 'next/font/google'
import { Suspense } from 'react'
import { SiteFooter, SiteHeader } from '../lib/site-chrome'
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
        <Suspense><SiteHeader /></Suspense>
        {children}
        <Suspense><SiteFooter /></Suspense>
      </body>
    </html>
  )
}

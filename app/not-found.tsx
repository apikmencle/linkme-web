import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-5 text-center">
      <p className="rise text-7xl font-bold text-blue-600">404</p>
      <h1 className="text-2xl font-bold">Halaman tidak ditemukan</h1>
      <Link href="/" className="rounded-2xl bg-ink px-6 py-3 font-semibold text-white">Ke beranda</Link>
    </main>
  )
}

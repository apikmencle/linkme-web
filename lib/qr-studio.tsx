'use client'

import { ChangeEvent, useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Icon } from './icon'

const MARK = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" rx="32" fill="#0d1333"/><g fill="none" stroke-width="6"><rect x="17" y="10" width="14" height="44" rx="7" stroke="#fff"/><rect x="24" y="14" width="27" height="22" rx="11" stroke="#c8f53c"/><path d="M31 18V28" stroke="#fff"/></g></svg>`
const PIXY = 'data:image/svg+xml,' + encodeURIComponent(MARK)

const load = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })

// Terang-gelapnya warna (0 sampai 1), untuk memastikan QR masih bisa dipindai
function light(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function QrStudio({ codes }: { codes: string[] }) {
  const [code, setCode] = useState('')
  const [dark, setDark] = useState('#0d1333')
  const [bg, setBg] = useState('#ffffff')
  const [logo, setLogo] = useState('pixy')
  const [custom, setCustom] = useState('')
  const [png, setPng] = useState('')
  const chosen = codes.includes(code) ? code : codes[0]
  const readable = (light(bg) + 0.05) / (light(dark) + 0.05) >= 4

  useEffect(() => {
    if (!chosen) return
    let active = true
    async function draw() {
      const canvas = document.createElement('canvas')
      // Koreksi error tinggi supaya logo di tengah tidak merusak QR
      await QRCode.toCanvas(canvas, `${location.origin}/${chosen}`, { width: 1024, margin: 2, errorCorrectionLevel: 'H', color: { dark, light: bg } })
      const src = logo === 'pixy' ? PIXY : logo === 'custom' ? custom : ''
      const ctx = canvas.getContext('2d')
      if (src && ctx) {
        const img = await load(src)
        const box = canvas.width * 0.2
        const start = (canvas.width - box) / 2
        ctx.fillStyle = bg
        ctx.fillRect(start - 12, start - 12, box + 24, box + 24)
        const scale = box / Math.max(img.width, img.height)
        const w = img.width * scale
        const h = img.height * scale
        ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h)
      }
      if (active) setPng(canvas.toDataURL('image/png'))
    }
    draw().catch(() => active && setPng(''))
    return () => {
      active = false
    }
  }, [chosen, dark, bg, logo, custom])

  // Gambar hanya dibaca di browser, tidak diunggah ke server
  function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      setCustom(String(reader.result))
      setLogo('custom')
    }
    reader.readAsDataURL(file)
  }

  const card = 'rise flex flex-col gap-3 rounded-3xl bg-white p-5 text-sm shadow-lg shadow-ink/10'
  const field = 'w-full rounded-xl border border-gray-400/50 px-4 py-3'
  if (!chosen) return <p className={card}>Buat link dulu untuk membuat QR code.</p>

  return (
    <section className={card}>
      <select aria-label="Pilih link" value={chosen} onChange={(e) => setCode(e.target.value)} className={field}>
        {codes.map((c) => <option key={c} value={c}>/{c}</option>)}
      </select>
      {png && <img src={png} alt={`QR code /${chosen}`} className="mx-auto w-full max-w-64 rounded-2xl border border-gray-400/30" />}
      <div className="grid grid-cols-2 gap-3">
        <label className="font-semibold">Warna QR
          <input type="color" value={dark} onChange={(e) => setDark(e.target.value)} className="mt-1 block h-11 w-full" />
        </label>
        <label className="font-semibold">Warna latar
          <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="mt-1 block h-11 w-full" />
        </label>
      </div>
      <select aria-label="Logo tengah" value={logo} onChange={(e) => setLogo(e.target.value)} className={field}>
        <option value="pixy">Logo PixyURL</option>
        <option value="none">Tanpa logo</option>
        {custom && <option value="custom">Logo saya</option>}
      </select>
      <label className="font-semibold"><Icon name="image" className="mr-2 text-blue-600" />Pakai logo sendiri
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={pick} className="mt-1 block w-full" />
      </label>
      {!readable && <p role="alert" className="text-red-600">Warna QR harus jauh lebih gelap daripada latar agar bisa dipindai.</p>}
      {png && readable && (
        <a href={png} download={`pixyurl-${chosen}.png`} className="rounded-xl bg-blue-600 px-4 py-3 text-center font-semibold text-white">
          <Icon name="download" className="mr-2" />Unduh PNG
        </a>
      )}
    </section>
  )
}

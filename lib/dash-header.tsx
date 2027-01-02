'use client'

import { type ReactNode, useEffect, useState } from 'react'
import { Icon } from './icon'

type Link = { id: string; code: string; status: string; expires_at: string | null; clicks: { count: number }[] }
type Note = { id: string; icon: string; text: string; code: string }

// Notifikasi dihitung dari data link, tidak butuh tabel baru
function notes(links: Link[]) {
  const now = Date.now()
  return links.flatMap((l): Note[] => {
    const out: Note[] = []
    const add = (type: string, icon: string, text: string) => out.push({ id: `${type}:${l.id}:${l.expires_at ?? ''}`, icon, text, code: l.code })
    const end = l.expires_at ? Date.parse(l.expires_at) : 0
    if (l.status === 'blocked') add('blokir', 'ban', `/${l.code} diblokir`)
    else if (end && end < now) add('habis', 'clock', `/${l.code} sudah kedaluwarsa`)
    else if (end && end - now < 3 * 86400000) add('hampir', 'hourglass-half', `/${l.code} segera kedaluwarsa`)
    const clicks = l.clicks[0]?.count ?? 0
    const goal = [1000, 100, 10].find((n) => clicks >= n)
    if (goal) add('klik' + goal, 'fire', `/${l.code} mencapai ${goal} klik`)
    return out
  }).slice(0, 20)
}

export const initial = (name: string) => name.trim().charAt(0).toUpperCase() || 'P'

export function DashHeader({ links, name, onLink, onProfile, onMenu, logo }: {
  links: Link[]
  name: string
  onLink: (code: string) => void
  onProfile: () => void
  onMenu: () => void
  logo: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState<string[]>([])
  const list = notes(links)
  const unread = list.filter((n) => !seen.includes(n.id)).length

  useEffect(() => {
    try {
      setSeen(JSON.parse(localStorage.getItem('pixyurl-notif') ?? '[]'))
    } catch {}
  }, [])

  function toggle() {
    // Ditandai sudah dibaca saat panel ditutup, disimpan di browser ini saja
    if (open) {
      const ids = list.map((n) => n.id)
      setSeen(ids)
      try {
        localStorage.setItem('pixyurl-notif', JSON.stringify(ids))
      } catch {}
    }
    setOpen(!open)
  }

  return (
    <header className="sticky top-0 z-[5] flex items-center gap-3 bg-ink px-4 py-3 text-white md:bg-white md:text-ink md:shadow-sm">
      <button onClick={onMenu} aria-label="Buka menu" className="h-11 w-11 rounded-xl text-2xl md:hidden"><Icon name="bars" /></button>
      <div className="md:hidden">{logo}</div>
      <div className="relative ml-auto">
        <button onClick={toggle} aria-expanded={open} aria-label={`Notifikasi, ${unread} belum dibaca`} className="relative h-11 w-11 rounded-full text-xl">
          <Icon name="bell" />
          {unread > 0 && <span className="absolute right-1 top-1 min-w-5 rounded-full bg-red-600 px-1 text-xs font-bold leading-5 text-white">{unread}</span>}
        </button>
        {open && (
          <div className="absolute -right-14 mt-2 max-h-96 w-[85vw] max-w-xs overflow-y-auto rounded-2xl bg-white p-2 text-sm text-ink shadow-2xl">
            <p className="px-3 py-2 font-bold">Notifikasi</p>
            {list.length === 0 && <p className="px-3 pb-3 opacity-60">Belum ada notifikasi.</p>}
            {list.map((n) => (
              <button key={n.id} onClick={() => { toggle(); onLink(n.code) }} className={`flex w-full gap-3 rounded-xl px-3 py-3 text-left ${seen.includes(n.id) ? 'opacity-60' : 'font-semibold'}`}>
                <Icon name={n.icon} className="fa-fw text-blue-600" />{n.text}
              </button>
            ))}
          </div>
        )}
      </div>
      <button onClick={onProfile} aria-label="Profil" className="flex items-center gap-2">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-lime font-bold text-ink">{initial(name)}</span>
        <span className="hidden max-w-32 truncate text-sm font-semibold sm:block">{name}</span>
      </button>
    </header>
  )
}

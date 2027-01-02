'use client'

import { FormEvent, useState } from 'react'
import { Icon } from './icon'

const field = 'mt-1 w-full rounded-xl border border-gray-400/50 px-4 py-3 font-normal outline-none focus:border-blue-600'

type Props = {
  url: string
  locked: boolean
  loading: boolean
  onSave: (changes: Record<string, unknown>[]) => void
  onCancel: () => void
}

export function EditLink({ url, locked, loading, onSave, onCancel }: Props) {
  const [target, setTarget] = useState(url)
  const [days, setDays] = useState('tetap')
  const [password, setPassword] = useState('')
  const [remove, setRemove] = useState(false)

  function submit(e: FormEvent) {
    e.preventDefault()
    const main: Record<string, unknown> = {}
    const next = target.trim()
    if (next !== url) main.url = /^[a-z][a-z0-9+.-]*:\/\//i.test(next) ? next : `https://${next}`
    if (days !== 'tetap') main.days = Number(days)
    // Password dikirim terpisah karena server memprosesnya sendiri
    const changes = Object.keys(main).length ? [main] : []
    if (remove) changes.push({ password: '' })
    else if (password) changes.push({ password })
    if (changes.length) onSave(changes)
    else onCancel()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 border-t border-gray-400/30 pt-3 text-sm font-semibold">
      <label>Link tujuan
        <input required inputMode="url" autoCapitalize="none" value={target} onChange={(e) => setTarget(e.target.value)} className={field} />
      </label>
      <label>Masa berlaku
        <select value={days} onChange={(e) => setDays(e.target.value)} className={field}>
          <option value="tetap">Tidak diubah</option>
          <option value="7">7 hari dari sekarang</option>
          <option value="30">30 hari dari sekarang</option>
          <option value="365">1 tahun dari sekarang</option>
          <option value="0">Tanpa batas</option>
        </select>
      </label>
      <label>{locked ? 'Password baru' : 'Pasang password'}
        <input type="password" minLength={6} maxLength={100} disabled={remove} autoComplete="new-password" value={password}
          onChange={(e) => setPassword(e.target.value)} placeholder={locked ? 'Kosongkan jika tidak diubah' : 'Opsional, minimal 6 karakter'} className={field} />
      </label>
      {locked && (
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={remove} onChange={(e) => setRemove(e.target.checked)} /> Hapus password
        </label>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onCancel} className="rounded-xl border border-gray-400/50 px-4 py-3">Batal</button>
        <button disabled={loading} className="rounded-xl bg-blue-600 px-4 py-3 text-white disabled:opacity-60">
          <Icon name="floppy-disk" className="mr-2" />Simpan
        </button>
      </div>
    </form>
  )
}

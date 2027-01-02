import { createHash, randomBytes } from 'node:crypto'
import { db } from './db'

const hash = (key: string) => createHash('sha256').update(key).digest('hex')

export function newKey() {
  const key = 'pxy_' + randomBytes(24).toString('base64url')
  return { key, key_hash: hash(key), hint: key.slice(0, 8) }
}

// null = key tidak dikenal atau pemiliknya diblokir
export async function apiUser(key: string) {
  const supabase = db()
  const found = await supabase.from('api_keys').select('user_id').eq('key_hash', hash(key)).maybeSingle()
  if (found.error || !found.data) return null
  const id = found.data.user_id as string
  const profile = await supabase.from('profiles').select('banned').eq('id', id).maybeSingle()
  if (profile.error || profile.data?.banned) return null
  await supabase.from('api_keys').update({ last_used_at: new Date().toISOString() }).eq('user_id', id)
  return { id }
}

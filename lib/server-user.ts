import { db } from './db'

// null = tidak login, token tidak sah, atau akun diblokir
export async function currentUser(req: Request) {
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '')
  if (!token) return null
  const supabase = db()
  const { data, error } = await supabase.auth.getUser(token)
  if (error) return null
  const profile = await supabase.from('profiles').select('banned').eq('id', data.user.id).maybeSingle()
  if (profile.error || profile.data?.banned) return null
  return data.user
}

import { newKey } from '../../../lib/api-key'
import { db } from '../../../lib/db'
import { currentUser } from '../../../lib/server-user'

const fail = (error: string, status: number) => Response.json({ error }, { status })

// Satu API key per akun. Hanya bisa dikelola lewat sesi login, bukan lewat API key
export async function GET(req: Request) {
  const user = await currentUser(req)
  if (!user) return fail('Silakan masuk', 401)
  const { data, error } = await db().from('api_keys').select('hint, created_at, last_used_at').eq('user_id', user.id).maybeSingle()
  if (error) return fail('Database bermasalah', 500)
  return Response.json({ info: data })
}

export async function POST(req: Request) {
  const user = await currentUser(req)
  if (!user) return fail('Silakan masuk', 401)
  const { key, key_hash, hint } = newKey()
  const { error } = await db()
    .from('api_keys')
    .upsert({ user_id: user.id, key_hash, hint, created_at: new Date().toISOString(), last_used_at: null })
  if (error) return fail('Database bermasalah', 500)
  // Key asli hanya dikirim sekali ini
  return Response.json({ key }, { status: 201 })
}

export async function DELETE(req: Request) {
  const user = await currentUser(req)
  if (!user) return fail('Silakan masuk', 401)
  const { error } = await db().from('api_keys').delete().eq('user_id', user.id)
  if (error) return fail('Database bermasalah', 500)
  return Response.json({ ok: true })
}

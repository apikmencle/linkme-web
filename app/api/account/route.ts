import { db } from '../../../lib/db'
import { currentUser } from '../../../lib/server-user'

const fail = (error: string, status: number) => Response.json({ error }, { status })

// Hapus akun sendiri beserta semua link. Akun diblokir sudah ditolak oleh currentUser
export async function DELETE(req: Request) {
  const user = await currentUser(req)
  if (!user) return fail('Silakan masuk', 401)
  const body = await req.json().catch(() => null)
  if (body?.confirm !== 'HAPUS') return fail('Ketik HAPUS untuk konfirmasi', 400)

  const supabase = db()
  const profile = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (profile.error) return fail('Database bermasalah', 500)
  if (profile.data?.role === 'admin') return fail('Akun admin tidak bisa dihapus dari sini', 403)

  // Link yang diblokir disimpan sebagai bukti, jadi penghapusan lewat admin
  const blocked = await supabase.from('links').select('id').eq('owner_id', user.id).eq('status', 'blocked').limit(1)
  if (blocked.error) return fail('Database bermasalah', 500)
  if (blocked.data.length) return fail('Akun punya link yang diblokir, hubungi admin', 409)

  const links = await supabase.from('links').delete().eq('owner_id', user.id)
  if (links.error) return fail('Gagal menghapus link', 500)
  const removed = await supabase.auth.admin.deleteUser(user.id)
  if (removed.error) return fail('Link sudah terhapus, tetapi akun gagal dihapus. Hubungi admin', 500)
  return Response.json({ ok: true })
}

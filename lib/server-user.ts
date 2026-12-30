import { db } from './db'

// Memeriksa token login di server. null = tidak login / token tidak sah
export async function currentUser(req: Request) {
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '')
  if (!token) return null
  const { data, error } = await db().auth.getUser(token)
  return error ? null : data.user
}

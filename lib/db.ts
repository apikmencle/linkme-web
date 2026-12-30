import { createClient } from '@supabase/supabase-js'

// Hanya untuk server. Jangan pernah diimpor di komponen 'use client'.
export function db() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) throw new Error('Env Supabase belum diisi')
  return createClient(url, key, { auth: { persistSession: false } })
}

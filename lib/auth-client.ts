import { createClient, SupabaseClient } from '@supabase/supabase-js'

// Untuk browser. Hanya memakai kunci publishable.
let client: SupabaseClient | undefined

export function authClient() {
  client ??= createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { flowType: 'pkce' } },
  )
  return client
}

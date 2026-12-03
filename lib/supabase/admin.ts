import { createClient } from '@supabase/supabase-js'

/**
 * Cliente administrativo (service role). Omite RLS.
 * SOLO para uso en el servidor: nunca importar desde Client Components.
 */
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  )
}

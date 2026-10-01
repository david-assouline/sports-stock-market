import 'server-only'
import { createClient } from '@supabase/supabase-js'

import type { Database } from '@/lib/supabase/types'

/**
 * Service-role Supabase client for server-only code (route handlers, server
 * components). Bypasses RLS, so never import it from client components.
 * Returns null when the environment is not configured.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) return null

  return createClient<Database>(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

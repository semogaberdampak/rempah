import "server-only";

import { createClient } from "@supabase/supabase-js";
import { supabaseSecretKey, supabaseUrl } from "@/lib/env";

/**
 * Service-role client. NEVER import this from a Client Component.
 * Used only after a server-side role check (ADMIN / OWNER / HRD), for
 * operations RLS intentionally forbids to normal users (role changes,
 * allowance and promo writes, HR approvals that need cross-user updates).
 */
export function createSupabaseAdminClient() {
  return createClient(supabaseUrl(), supabaseSecretKey(), {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Service-role admin client — bypasses RLS.
 * USE ONLY in server-side trusted code paths:
 *   - Background jobs
 *   - Webhook handlers (after signature verification)
 *   - Admin-role Route Handlers (after RBAC check)
 *   - Inventory atomic operations
 *
 * NEVER use in browser code or expose to client components.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Missing SUPABASE_SERVICE_ROLE_KEY — this client must only be used server-side"
    );
  }

  return createClient<Database>(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

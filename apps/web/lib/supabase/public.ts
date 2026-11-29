import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Public read-only Supabase client (anon key, cookie-free, RLS enforced).
 * Safe for static / ISR Server Components (`/collections`, `/products/[slug]`).
 * Returns null if Supabase env vars are not yet configured (allows builds &
 * smoke tests before DB provisioning).
 */
export function createPublicClient(): SupabaseClient<Database> | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey || url.includes("placeholder.supabase.co") || url.includes("your-project.supabase.co")) {
    return null;
  }

  return createSupabaseClient<Database>(url, anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import type { Database } from "@/lib/supabase/database.types";

export async function createSupabaseServerClient(): Promise<SupabaseClient<Database> | null> {
  const cfg = getSupabasePublicConfig();
  if (!cfg.isConfigured) return null;

  const cookieStore = await cookies();

  return createServerClient<Database>(cfg.url, cfg.publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called inside a Server Component where setting cookies is ignored cleanly.
        }
      },
    },
  });
}

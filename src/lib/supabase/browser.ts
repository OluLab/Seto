import { createBrowserClient } from "@supabase/ssr";
import { supabaseEnv } from "@/lib/env";

export function createClient() {
  const { url, key } = supabaseEnv();
  // auth/confirm reads the email link itself, so the automatic check is off.
  return createBrowserClient(url, key, { auth: { detectSessionInUrl: false } });
}

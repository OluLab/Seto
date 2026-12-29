// NEXT_PUBLIC_ values are pasted into the browser code at build time, so they have
// to be written out in full here rather than looked up by name.
export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Supabase isn't configured. Copy .env.example to .env.local and fill it in (on Vercel, add the same variables in Project Settings).",
    );
  }
  return { url, key };
}

/**
 * The address used in email links. It comes from configuration, never from the
 * request's Host header, because an attacker can fake that header and send you a
 * reset link that points at their site.
 */
export function siteUrl(env: Record<string, string | undefined> = process.env) {
  if (env.SITE_URL) return env.SITE_URL.replace(/\/+$/, "");
  if (env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  return "http://localhost:3000";
}

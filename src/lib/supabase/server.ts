import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import type { Database } from "@/lib/database.types";
import { supabaseEnv } from "@/lib/env";

/** Acts as the logged-in user, so Row Level Security applies to every query. */
export async function createClient() {
  await connection(); // Personal data: wait for a real visit, never prepare it ahead.
  const cookieStore = await cookies();
  const { url, key } = supabaseEnv();
  return createServerClient<Database>(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Server Components can't write cookies. proxy.ts refreshes them instead.
        }
      },
    },
  });
}

/**
 * Used only to request sign-up and reset emails. The normal client makes links that
 * open only in the browser that asked for them. On iPhone the installed app and
 * Safari keep separate storage, so those links would fail. These work anywhere.
 */
export function createEmailLinkClient() {
  const { url, key } = supabaseEnv();
  return createPlainClient<Database>(url, key, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false },
  });
}

/** Not logged in as anyone. The calendar feed uses it, and it can only call feed_items(). */
export function createAnonClient() {
  const { url, key } = supabaseEnv();
  return createPlainClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/**
 * The logged-in user, or a redirect to login. Every private page and action calls
 * this itself rather than relying on proxy.ts alone. getClaims checks the token's
 * signature; getSession would trust whatever the cookie says.
 */
export const requireUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  return { id: data.claims.sub, email: data.claims.email ?? "" };
});

/** The data, or an error the error screen can catch. Never a silent empty list. */
export async function must<R extends { data: unknown; error: { message: string } | null }>(query: PromiseLike<R>) {
  const { data, error } = await query;
  if (error) throw new Error(`Database: ${error.message}`);
  return data as NonNullable<R["data"]>;
}

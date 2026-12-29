import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "@/lib/env";

const GUEST_ONLY = ["/login", "/signup", "/forgot-password"];
const PUBLIC = [...GUEST_ONLY, "/auth/confirm"];

/** Runs before each page: keeps the session fresh and sends guests to login. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = supabaseEnv();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // Keep this straight after createServerClient: it's what refreshes the session.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const { pathname } = request.nextUrl;

  if (!signedIn && !PUBLIC.includes(pathname)) return redirectTo("/login");
  if (signedIn && GUEST_ONLY.includes(pathname)) return redirectTo("/");
  return response;

  // Carries refreshed cookies over, otherwise the redirect would log you out.
  function redirectTo(path: string) {
    const redirect = NextResponse.redirect(new URL(path, request.url));
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    for (const name of ["cache-control", "expires", "pragma"]) {
      const value = response.headers.get(name);
      if (value) redirect.headers.set(name, value);
    }
    return redirect;
  }
}

// feed/ is left out because calendar apps have no session. Its own secret protects it.
export const config = {
  matcher: ["/((?!_next/static|_next/image|manifest.webmanifest|feed/|.*\\.(?:png|ico|svg)$).*)"],
};

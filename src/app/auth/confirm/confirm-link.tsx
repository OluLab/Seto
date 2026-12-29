"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { parseEmailLink } from "@/lib/auth-validation";
import { createClient } from "@/lib/supabase/browser";

/** Where every email link lands. */
export function ConfirmLink() {
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // The link is single use, and dev mode runs effects twice.
    started.current = true;

    async function run() {
      const link = parseEmailLink(window.location.hash);
      // Take the tokens out of the address bar and the browser history.
      window.history.replaceState(null, "", window.location.pathname);

      if (link.kind === "confirmed") return window.location.replace("/login?confirmed=1");
      if (link.kind === "recovery") {
        const { error } = await createClient().auth.setSession({
          access_token: link.accessToken,
          refresh_token: link.refreshToken,
        });
        if (!error) return window.location.replace("/new-password");
      }
      setFailed(true);
    }
    run().catch(() => setFailed(true));
  }, []);

  if (!failed) return <p role="status">Checking your link…</p>;
  return (
    <div role="alert">
      <h1 className="text-2xl">This link doesn&apos;t work</h1>
      <p className="mt-2 text-muted">
        It may have expired or already been used. If you were confirming your email, try logging in first.
      </p>
      <div className="mt-6 flex flex-wrap gap-x-6">
        <Link href="/login" className="py-2.5 underline underline-offset-4">Log in</Link>
        <Link href="/forgot-password" className="py-2.5 underline underline-offset-4">Get a new reset link</Link>
      </div>
    </div>
  );
}

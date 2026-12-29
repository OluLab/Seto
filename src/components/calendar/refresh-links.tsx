"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

export async function requestRefresh(id?: string) {
  const response = await fetch("/calendar-links/refresh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id }),
  });
  if (!response.ok) throw new Error("refresh failed");
}

/** Updates linked calendars older than an hour while you look at what's already there. */
export function RefreshLinks({ stale }: { stale: boolean }) {
  const router = useRouter();
  const started = useRef(false);
  useEffect(() => {
    if (!stale || started.current) return;
    started.current = true;
    requestRefresh()
      .then(() => router.refresh())
      .catch(() => {}) // offline, most likely; Settings shows when each last updated
      .finally(() => (started.current = false));
  }, [stale, router]);
  return null;
}

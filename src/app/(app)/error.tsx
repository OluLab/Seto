"use client";

import { button } from "@/lib/styles";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="rounded-2xl border border-line bg-surface p-6">
      <h1 className="text-2xl">This didn&apos;t load</h1>
      <p className="mt-2 text-muted">
        Nothing is lost. Check your connection and try again. If you&apos;ve just updated Seto, its database may need the latest migration (see the README).
      </p>
      <button type="button" onClick={reset} className={`${button.primary} mt-5`}>Try again</button>
    </div>
  );
}

export function Loading({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" className="mt-6 rounded-2xl border border-line bg-surface p-5">
      <span className="sr-only">Loading…</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="my-3 h-6 animate-pulse rounded-lg bg-tint" />
      ))}
    </div>
  );
}
